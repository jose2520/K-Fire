import { NextResponse } from "next/server";
import { cellToLatLng, cellToParent, cellsToMultiPolygon, getResolution, latLngToCell } from "h3-js";
import { parquetRead } from "hyparquet";
import { compressors } from "hyparquet-compressors";
import type { Bbox, CellRow } from "@/lib/types";

export const runtime = "nodejs";

/**
 * Multi-resolution global spatial harmonization API backed by the open Apache 2.0
 * Fire Harmony / NASA FIRMS Parquet datasets, snapped into Colombia-identical regular
 * square grids so zooming in smoothly reveals finer non-overlapping squares everywhere on Earth:
 *
 *  - Viewport HD zoom (`viewport=w,s,e,n` when zoomed in >= 5 on WORLD, continents, or megacountries):
 *      dynamically reads ONLY the H3 Level-5 (~15 km) partitions overlapping the visible viewport
 *      -> crisp 0.15° squares anywhere on Earth!
 *  - Countries & states with <= 14 L1 partitions (Venezuela, Argentina, Chile, Mexico, Peru, Spain,
 *    France, Italy, Indonesia, and every state/province worldwide):
 *      reads H3 Level-5 Parquet partitions -> 0.15° square grid (0.5° zoomed out -> 0.15° zoomed in).
 *  - Unzoomed megacountries (> 14 L1 partitions: Brazil, USA, Russia, Canada, China, Australia),
 *    continents, and WORLD overview:
 *      reads H3 Level-4 (~35 km) quarterly Parquet files -> 0.35° square grid.
 */
const BASE = "https://warren-530.github.io/fire-harmony/data";
const TTL_MS = 24 * 60 * 60 * 1000;
const MAX_L1_PARTITIONS_FOR_L5 = 14;
const MAX_VIEWPORT_L1 = 10;
const ALLOWED_KINDS = new Set(["world", "continent", "country", "state"]);
const SAFE_KEY = /^[A-Za-z0-9_-]{1,80}$/;

const webKey = (id: string) => id.replace(/[^A-Za-z0-9_-]/g, "_");

interface OutlineCacheEntry {
  cells: Set<string>;
  resolutions: number[];
  regions: string[];
  fitBbox: Bbox | null;
  ts: number;
}

interface CompactRow {
  h3: string;
  yr: number;
  mo: number;
  h: number;
}

let l5IndexCache: { map: Record<string, string>; ts: number } | null = null;
const outlineCache = new Map<string, OutlineCacheEntry>();
// Cache parsed L5 partitions by L1 id (each holds all years; capped to keep RAM bounded)
const l5PartCache = new Map<string, { rows: CompactRow[]; ts: number }>();
// Cache parsed L4 quarterly files by "YYYYqQ"
const l4QuarterCache = new Map<string, { rows: CompactRow[]; ts: number }>();
// Cache H3 -> [lat, lon] conversions across requests
const coordCache = new Map<string, [number, number]>();

function latLonOf(h3: string): [number, number] {
  const hit = coordCache.get(h3);
  if (hit) return hit;
  const pt = cellToLatLng(h3) as [number, number];
  if (coordCache.size > 180_000) coordCache.clear();
  coordCache.set(h3, pt);
  return pt;
}

async function getL5Index(): Promise<Record<string, string>> {
  const now = Date.now();
  if (l5IndexCache && now - l5IndexCache.ts < TTL_MS) return l5IndexCache.map;
  const res = await fetch(`${BASE}/meta.json`, {
    headers: { Accept: "application/json", "User-Agent": "K-Fire-Web/1.0" },
    cache: "no-store",
  });
  if (!res.ok) throw new Error(`meta.json HTTP ${res.status}`);
  const meta = (await res.json()) as { files?: { l5?: { index?: Record<string, string> } } };
  const map = meta.files?.l5?.index ?? {};
  l5IndexCache = { map, ts: now };
  return map;
}

function unwrapRing(ring: number[][]): number[][] {
  if (ring.length === 0) return ring;
  const out: number[][] = [[ring[0][0], ring[0][1]]];
  let prevLon = ring[0][0];
  for (let i = 1; i < ring.length; i++) {
    let lon = ring[i][0];
    while (lon - prevLon > 180) lon -= 360;
    while (lon - prevLon < -180) lon += 360;
    out.push([Math.round(lon * 1000) / 1000, Math.round(ring[i][1] * 1000) / 1000]);
    prevLon = lon;
  }
  return out;
}

function smartBbox(multiPoly: number[][][][]): Bbox | null {
  if (!multiPoly.length) return null;
  const polys = multiPoly
    .map((poly) => {
      const ring = poly[0] ?? [];
      let w = Infinity, s = Infinity, e = -Infinity, n = -Infinity;
      for (const [lon, lat] of ring) {
        if (lon < w) w = lon;
        if (lon > e) e = lon;
        if (lat < s) s = lat;
        if (lat > n) n = lat;
      }
      if (!Number.isFinite(w) || e - w > 170) return null;
      return { w, s, e, n, area: Math.max(0.01, (e - w) * (n - s)) };
    })
    .filter((p): p is { w: number; s: number; e: number; n: number; area: number } => p != null);

  if (!polys.length) return null;
  polys.sort((a, b) => b.area - a.area);
  const main = polys[0];
  const mainCx = (main.w + main.e) / 2;
  const mainCy = (main.s + main.n) / 2;

  let w = main.w, s = main.s, e = main.e, n = main.n;
  const maxDx = Math.max(4, Math.min(18, (main.e - main.w) * 0.65));
  const maxDy = Math.max(3, Math.min(14, (main.n - main.s) * 0.65));
  for (const p of polys.slice(1)) {
    const cx = (p.w + p.e) / 2;
    const cy = (p.s + p.n) / 2;
    if (Math.abs(cx - mainCx) < maxDx && Math.abs(cy - mainCy) < maxDy) {
      if (p.w < w) w = p.w;
      if (p.e > e) e = p.e;
      if (p.s < s) s = p.s;
      if (p.n > n) n = p.n;
    }
  }
  return [
    Math.max(-179.5, Math.round(w * 100) / 100),
    Math.max(-84, Math.round(s * 100) / 100),
    Math.min(179.5, Math.round(e * 100) / 100),
    Math.min(84, Math.round(n * 100) / 100),
  ];
}

async function getOutline(kind: string, id: string): Promise<OutlineCacheEntry | null> {
  const key = `${kind}/${webKey(id)}`;
  const now = Date.now();
  const hit = outlineCache.get(key);
  if (hit && now - hit.ts < TTL_MS) return hit;

  const res = await fetch(`${BASE}/web/outline/${key}.json`, {
    headers: { Accept: "application/json", "User-Agent": "K-Fire-Web/1.0" },
    cache: "no-store",
  });
  if (!res.ok) return null;
  const raw = (await res.json()) as { cells?: string[]; regions?: string[] };
  const cellArr = Array.isArray(raw.cells) ? raw.cells : [];
  if (!cellArr.length) return null;

  const cells = new Set<string>();
  const resSet = new Set<number>();
  for (const c of cellArr) {
    try {
      resSet.add(getResolution(c));
      cells.add(c);
    } catch {
      /* ignore invalid */
    }
  }

  let multi: number[][][][] = [];
  try {
    multi = cellsToMultiPolygon(cellArr, true).map((poly) => poly.map(unwrapRing));
  } catch {
    multi = [];
  }

  const fitBbox = smartBbox(multi);

  const entry: OutlineCacheEntry = {
    cells,
    resolutions: [...resSet].sort((a, b) => b - a),
    regions: Array.isArray(raw.regions) ? raw.regions : [],
    fitBbox,
    ts: now,
  };
  if (outlineCache.size >= 240) {
    const oldest = outlineCache.keys().next().value;
    if (oldest) outlineCache.delete(oldest);
  }
  outlineCache.set(key, entry);
  return entry;
}

async function readParquetCompact(url: string): Promise<CompactRow[] | null> {
  const res = await fetch(url, { headers: { "User-Agent": "K-Fire-Web/1.0" }, cache: "no-store" });
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`parquet ${url} HTTP ${res.status}`);
  const ab = await res.arrayBuffer();
  const out: CompactRow[] = [];
  await parquetRead({
    file: ab,
    compressors,
    columns: ["h3", "yr", "mo", "h"],
    onComplete: (rows: unknown[][]) => {
      for (let i = 0; i < rows.length; i++) {
        const r = rows[i];
        const h = Number(r[3]);
        if (!(h > 0)) continue;
        out.push({ h3: String(r[0]), yr: Number(r[1]), mo: Number(r[2]), h });
      }
    },
  });
  return out;
}

async function getL5Partition(l1: string, relPath: string): Promise<CompactRow[]> {
  const now = Date.now();
  const hit = l5PartCache.get(l1);
  if (hit && now - hit.ts < TTL_MS) return hit.rows;
  const rows = (await readParquetCompact(`${BASE}/${relPath}`)) ?? [];
  if (l5PartCache.size >= 80) {
    const oldest = l5PartCache.keys().next().value;
    if (oldest) l5PartCache.delete(oldest);
  }
  l5PartCache.set(l1, { rows, ts: now });
  return rows;
}

async function getL4Quarter(year: number, month: number): Promise<CompactRow[]> {
  const q = Math.ceil(month / 3);
  const key = `${year}q${q}`;
  const now = Date.now();
  const hit = l4QuarterCache.get(key);
  if (hit && now - hit.ts < TTL_MS) return hit.rows;
  const rows = (await readParquetCompact(`${BASE}/web/map_l4/${key}.parquet`)) ?? [];
  if (l4QuarterCache.size >= 24) {
    const oldest = l4QuarterCache.keys().next().value;
    if (oldest) l4QuarterCache.delete(oldest);
  }
  l4QuarterCache.set(key, { rows, ts: now });
  return rows;
}

function belongsToOutline(h3: string, h3Res: number, outline: OutlineCacheEntry): boolean {
  for (const r of outline.resolutions) {
    if (r === h3Res) {
      if (outline.cells.has(h3)) return true;
    } else if (r < h3Res) {
      if (outline.cells.has(cellToParent(h3, r))) return true;
    }
  }
  return false;
}

const BASELINE_START = 2003;
const BASELINE_END = 2022;
const BASELINE_YEARS = BASELINE_END - BASELINE_START + 1;
const CACHE_HEADER =
  process.env.NODE_ENV === "production" ? "public, max-age=600, s-maxage=43200" : "no-store";

/**
 * Compute exact 2003–2022 calendar-month baseline median per snapped square from
 * the already-cached L5 rows in RAM (zeros counted for inactive baseline years).
 */
function baselineMedians(
  parts: CompactRow[][],
  month: number,
  step: number,
  activeKeys: Set<string>,
): Map<string, number> {
  const byCellYear = new Map<string, Map<number, number>>();
  for (const rows of parts) {
    for (let i = 0; i < rows.length; i++) {
      const row = rows[i];
      if (row.mo !== month || row.yr < BASELINE_START || row.yr > BASELINE_END) continue;
      const [lat, lon] = latLonOf(row.h3);
      const glon = Math.round((Math.floor(lon / step) * step + step / 2) * 1000) / 1000;
      const glat = Math.round((Math.floor(lat / step) * step + step / 2) * 1000) / 1000;
      const key = `${step}_${glon}_${glat}`;
      if (!activeKeys.has(key)) continue;
      let yrMap = byCellYear.get(key);
      if (!yrMap) {
        yrMap = new Map<number, number>();
        byCellYear.set(key, yrMap);
      }
      yrMap.set(row.yr, (yrMap.get(row.yr) ?? 0) + row.h);
    }
  }
  const medians = new Map<string, number>();
  for (const key of activeKeys) {
    const yrMap = byCellYear.get(key);
    if (!yrMap || yrMap.size === 0) {
      medians.set(key, 0);
      continue;
    }
    const vals: number[] = [];
    for (let y = BASELINE_START; y <= BASELINE_END; y++) vals.push(yrMap.get(y) ?? 0);
    vals.sort((a, b) => a - b);
    const mid = BASELINE_YEARS / 2;
    const med = (vals[mid - 1] + vals[mid]) / 2;
    medians.set(key, Math.round(med * 100) / 100);
  }
  return medians;
}

/**
 * Snap H3 cell centers cleanly onto a regular, non-overlapping square grid of `step` degrees
 * (exact same spatial pattern as Colombia's 0.1° square mosaic).
 */
function snapToSquareGrid(
  items: { h3: string; h: number }[],
  year: number,
  month: number,
  step: number,
  partsForBaseline?: CompactRow[][],
): CellRow[] {
  const agg = new Map<string, { lon: number; lat: number; h: number }>();
  for (let i = 0; i < items.length; i++) {
    const { h3, h } = items[i];
    const [lat, lon] = latLonOf(h3);
    const glon = Math.round((Math.floor(lon / step) * step + step / 2) * 1000) / 1000;
    const glat = Math.round((Math.floor(lat / step) * step + step / 2) * 1000) / 1000;
    const key = `${step}_${glon}_${glat}`;
    const prev = agg.get(key);
    if (prev) prev.h += h;
    else agg.set(key, { lon: glon, lat: glat, h });
  }
  const medians =
    partsForBaseline && agg.size > 0
      ? baselineMedians(partsForBaseline, month, step, new Set(agg.keys()))
      : null;
  const out: CellRow[] = [];
  for (const [cell, v] of agg.entries()) {
    out.push({
      cell,
      lat: v.lat,
      lon: v.lon,
      year,
      month,
      harmonized: Math.round(v.h * 100) / 100,
      median: medians ? (medians.get(cell) ?? 0) : null,
    });
  }
  return out;
}

function parseViewport(raw: string | null): Bbox | null {
  if (!raw) return null;
  const parts = raw.split(",").map(Number);
  if (parts.length !== 4 || parts.some((n) => !Number.isFinite(n))) return null;
  const w = Math.max(-180, Math.min(180, parts[0]));
  const s = Math.max(-85, Math.min(85, parts[1]));
  const e = Math.max(-180, Math.min(180, parts[2]));
  const n = Math.max(-85, Math.min(85, parts[3]));
  if (e <= w || n <= s) return null;
  return [w, s, e, n];
}

/** Find all H3 Level-1 partitions overlapping a zoomed-in map viewport, sorted nearest to viewport center. */
function viewportL1Regions(vp: Bbox, available: Record<string, string>, restrictTo?: string[] | null): string[] {
  const [w, s, e, n] = vp;
  const restrict = restrictTo ? new Set(restrictTo) : null;
  const seen = new Set<string>();
  const steps = 7;
  for (let iy = 0; iy <= steps; iy++) {
    const lat = s + ((n - s) * iy) / steps;
    for (let ix = 0; ix <= steps; ix++) {
      const lon = w + ((e - w) * ix) / steps;
      try {
        const l1 = latLngToCell(lat, lon, 1);
        if (available[l1] && (!restrict || restrict.has(l1))) seen.add(l1);
      } catch {
        /* ignore pole edge */
      }
    }
  }
  const cLat = (s + n) / 2;
  const cLon = (w + e) / 2;
  return [...seen]
    .sort((a, b) => {
      const [la, loa] = latLonOf(a);
      const [lb, lob] = latLonOf(b);
      return (la - cLat) ** 2 + (loa - cLon) ** 2 - ((lb - cLat) ** 2 + (lob - cLon) ** 2);
    })
    .slice(0, MAX_VIEWPORT_L1);
}

export async function GET(req: Request) {
  const sp = new URL(req.url).searchParams;
  const year = Number(sp.get("year"));
  const month = Number(sp.get("month"));
  if (!Number.isInteger(year) || year < 2000 || year > 2030 || !Number.isInteger(month) || month < 1 || month > 12) {
    return NextResponse.json({ error: "invalid_params" }, { status: 400 });
  }

  const kind = sp.get("kind") ?? "world";
  const id = sp.get("id") ?? "";
  const validPlace = kind !== "world" && ALLOWED_KINDS.has(kind) && SAFE_KEY.test(webKey(id));
  const viewport = parseViewport(sp.get("viewport"));

  try {
    const placeOutline = validPlace ? await getOutline(kind, id) : null;

    // Strategy 0: Viewport-adaptive HD Level-5 (~15 km -> 0.15° squares) for zoomed-in views on
    // WORLD, continents, and megacountries (Brazil, USA, Russia, Canada, China, Australia, etc.).
    const isViewportZoom =
      viewport != null &&
      viewport[2] - viewport[0] <= 42 &&
      viewport[3] - viewport[1] <= 30;

    if (isViewportZoom && viewport) {
      const idx = await getL5Index();
      const l1s = viewportL1Regions(viewport, idx, placeOutline ? placeOutline.regions : null);
      const parts = await Promise.all(l1s.map((r) => getL5Partition(r, idx[r])));
      const [w, s, e, n] = viewport;
      const pad = 0.3;
      const matched: { h3: string; h: number }[] = [];
      for (const rows of parts) {
        for (let i = 0; i < rows.length; i++) {
          const row = rows[i];
          if (row.yr !== year || row.mo !== month) continue;
          const [lat, lon] = latLonOf(row.h3);
          if (lat < s - pad || lat > n + pad || lon < w - pad || lon > e + pad) continue;
          if (placeOutline && !belongsToOutline(row.h3, 5, placeOutline)) continue;
          matched.push({ h3: row.h3, h: row.h });
        }
      }
      const cells = snapToSquareGrid(matched, year, month, 0.15, parts);
      return NextResponse.json(
        { cells, cellSize: 0.15, fitBbox: null, mode: "viewport-l5" },
        { status: 200, headers: { "Cache-Control": CACHE_HEADER } },
      );
    }

    // Strategy 1: True high-resolution H3 Level-5 (~15 km) -> 0.15° square mosaic (same feel as Colombia!)
    // Used for countries & states touching <= 14 L1 partitions (Venezuela, Argentina, Chile, Mexico, Peru, Spain, all states...)
    const canUseL5 =
      placeOutline != null &&
      placeOutline.regions.length > 0 &&
      placeOutline.regions.length <= MAX_L1_PARTITIONS_FOR_L5 &&
      kind !== "continent";

    if (canUseL5 && placeOutline) {
      const idx = await getL5Index();
      const parts = await Promise.all(
        placeOutline.regions.map((r) => (idx[r] ? getL5Partition(r, idx[r]) : Promise.resolve([]))),
      );
      const matched: { h3: string; h: number }[] = [];
      for (const rows of parts) {
        for (let i = 0; i < rows.length; i++) {
          const row = rows[i];
          if (row.yr !== year || row.mo !== month) continue;
          if (!belongsToOutline(row.h3, 5, placeOutline)) continue;
          matched.push({ h3: row.h3, h: row.h });
        }
      }
      const cells = snapToSquareGrid(matched, year, month, 0.15, parts);
      return NextResponse.json(
        { cells, cellSize: 0.15, fitBbox: placeOutline.fitBbox, mode: "full-l5" },
        { status: 200, headers: { "Cache-Control": CACHE_HEADER } },
      );
    }

    // Strategy 2: H3 Level-4 (~35 km) quarterly Parquet -> 0.35° square mosaic
    // Used for WORLD, continents, and giant continental countries (Brazil, USA, Russia, Canada, China, Australia).
    const qRows = await getL4Quarter(year, month);
    const matched: { h3: string; h: number }[] = [];

    // Precompute L4 / L3 membership set if a place outline has finer L5 cells (e.g. a very fragmented country)
    let placeL4Set: Set<string> | null = null;
    if (placeOutline) {
      placeL4Set = new Set<string>();
      for (const c of placeOutline.cells) {
        const r = getResolution(c);
        if (r === 4) placeL4Set.add(c);
        else if (r > 4) placeL4Set.add(cellToParent(c, 4));
      }
    }

    for (let i = 0; i < qRows.length; i++) {
      const row = qRows[i];
      if (row.yr !== year || row.mo !== month) continue;
      if (placeOutline) {
        const ok =
          (placeL4Set && placeL4Set.has(row.h3)) ||
          belongsToOutline(row.h3, 4, placeOutline);
        if (!ok) continue;
      }
      matched.push({ h3: row.h3, h: row.h });
    }

    const step = 0.35;
    const cells = snapToSquareGrid(matched, year, month, step);
    return NextResponse.json(
      { cells, cellSize: step, fitBbox: placeOutline?.fitBbox ?? null, mode: "full-l4" },
      { status: 200, headers: { "Cache-Control": CACHE_HEADER } },
    );
  } catch {
    return NextResponse.json({ error: "upstream_unreachable" }, { status: 502 });
  }
}
