import { NextResponse } from "next/server";
import { cellToLatLng, latLngToCell } from "h3-js";
import { asyncBufferFromUrl, parquetMetadataAsync, parquetRead } from "hyparquet";
import { compressors } from "hyparquet-compressors";
import type { AsyncBuffer, FileMetaData } from "hyparquet";
import type { Bbox, PixelDetection } from "@/lib/types";

export const runtime = "nodejs";

/**
 * Global real MODIS (~1 km) & VIIRS (375 m) pixel footprints API.
 *
 * Streams individual NASA FIRMS satellite detections for ANY zoomed-in viewport
 * worldwide (2000–2026) directly from the open Apache 2.0 Fire Harmony Parquet
 * archive on Hugging Face using HTTP Range Requests + Parquet row-group date pruning.
 *
 * Zero invented detections: every pixel is a real NASA FIRMS observation. Because
 * the global archive stores lat/lon/frp/satellite/date/daynight/confidence without
 * per-pixel scan/track, footprints use nominal nadir size (1 km MODIS, 375 m VIIRS).
 */
const HF_HOTSPOTS_BASE = "https://huggingface.co/datasets/warrensaw530/fire-harmony/resolve/main/v1.0/hotspots";
const INDEX_TTL_MS = 24 * 60 * 60 * 1000;
const HANDLE_TTL_MS = 12 * 60 * 1000; // HF signed CDN URLs refresh cleanly every 12 min
const MONTH_TTL_MS = 60 * 60 * 1000;
const MAX_L1_PER_VIEW = 4;
const MAX_PIXELS = 2800;
const MAX_MODIS = 1000;

const SAT_LIST = ["Terra", "Aqua", "S-NPP", "NOAA-20", "NOAA-21"] as const;
const DN_LIST: (PixelDetection["dn"])[] = [null, "D", "N"];
const CONF_LIST: (string | null)[] = [null, "low", "nominal", "high"];

interface RowGroupSpan {
  rowStart: number;
  rowEnd: number;
  minMs: number;
  maxMs: number;
}

interface L1Handle {
  file: AsyncBuffer;
  meta: FileMetaData;
  rowGroups: RowGroupSpan[];
  ts: number;
}

interface CompactMonthBuf {
  count: number;
  lat: Float32Array;
  lon: Float32Array;
  frp: Float32Array;
  day: Uint8Array;
  sat: Uint8Array;
  dn: Uint8Array;
  conf: Uint8Array;
  ts: number;
}

let hotspotsIndexCache: { regions: Set<string>; ts: number } | null = null;
const l1HandleCache = new Map<string, L1Handle>();
const monthBufCache = new Map<string, CompactMonthBuf>();

function pad2(n: number): string {
  return n < 10 ? `0${n}` : String(n);
}

function encodeSat(raw: unknown): number {
  if (typeof raw !== "string") return -1;
  const s = raw.trim().toLowerCase();
  if (s === "terra" || s === "t") return 0;
  if (s === "aqua" || s === "a") return 1;
  if (s.includes("npp") || s === "n" || s === "s-npp" || s === "suomi-npp") return 2;
  if (s.includes("20") || s === "j1" || s === "n20") return 3;
  if (s.includes("21") || s === "j2" || s === "n21") return 4;
  return -1;
}

function encodeDn(raw: unknown): number {
  if (typeof raw !== "string" || !raw) return 0;
  const ch = raw.charCodeAt(0);
  if (ch === 68 || ch === 100) return 1; // D / d
  if (ch === 78 || ch === 110) return 2; // N / n
  return 0;
}

function encodeConf(raw: unknown): number {
  if (typeof raw !== "string" || !raw) return 0;
  const s = raw.toLowerCase();
  if (s === "l" || s === "low") return 1;
  if (s === "n" || s === "nominal") return 2;
  if (s === "h" || s === "high") return 3;
  return 0;
}

async function getHotspotsIndex(): Promise<Set<string>> {
  const now = Date.now();
  if (hotspotsIndexCache && now - hotspotsIndexCache.ts < INDEX_TTL_MS) {
    return hotspotsIndexCache.regions;
  }
  const res = await fetch(`${HF_HOTSPOTS_BASE}/index.json`, {
    headers: { Accept: "application/json", "User-Agent": "K-Fire-Web/1.0" },
    cache: "no-store",
  });
  if (!res.ok) throw new Error(`hotspots index HTTP ${res.status}`);
  const raw = (await res.json()) as { regions?: Record<string, unknown> };
  const regions = new Set<string>(Object.keys(raw.regions ?? {}));
  hotspotsIndexCache = { regions, ts: now };
  return regions;
}

async function resolveCdnUrl(hfUrl: string): Promise<string> {
  try {
    const head = await fetch(hfUrl, {
      method: "HEAD",
      redirect: "follow",
      headers: { "User-Agent": "K-Fire-Web/1.0" },
      cache: "no-store",
    });
    if (head.ok && head.url) return head.url;
  } catch {
    /* fallback to original HF URL */
  }
  return hfUrl;
}

async function getL1Handle(l1: string, forceRefresh = false): Promise<L1Handle> {
  const now = Date.now();
  if (!forceRefresh) {
    const hit = l1HandleCache.get(l1);
    if (hit && now - hit.ts < HANDLE_TTL_MS) return hit;
  }
  const hfUrl = `${HF_HOTSPOTS_BASE}/l1=${l1}.parquet`;
  const url = await resolveCdnUrl(hfUrl);
  const file = await asyncBufferFromUrl({ url });
  const meta = await parquetMetadataAsync(file);

  const rowGroups: RowGroupSpan[] = [];
  let offset = 0;
  for (let i = 0; i < meta.row_groups.length; i++) {
    const rg = meta.row_groups[i];
    const nRows = Number(rg.num_rows);
    const dateCol = rg.columns.find((c) => c.meta_data?.path_in_schema?.join(".") === "date");
    const dMin = dateCol?.meta_data?.statistics?.min_value;
    const dMax = dateCol?.meta_data?.statistics?.max_value;
    const minMs = dMin instanceof Date ? dMin.getTime() : -Infinity;
    const maxMs = dMax instanceof Date ? dMax.getTime() : Infinity;
    rowGroups.push({ rowStart: offset, rowEnd: offset + nRows, minMs, maxMs });
    offset += nRows;
  }

  const entry: L1Handle = { file, meta, rowGroups, ts: now };
  if (l1HandleCache.size >= 48) {
    const oldest = l1HandleCache.keys().next().value;
    if (oldest) l1HandleCache.delete(oldest);
  }
  l1HandleCache.set(l1, entry);
  return entry;
}

async function readMonthRows(handle: L1Handle, year: number, month: number): Promise<CompactMonthBuf> {
  const minT = Date.UTC(year, month - 1, 1);
  const maxT = Date.UTC(year, month, 0, 23, 59, 59, 999);
  const matching = handle.rowGroups.filter((rg) => rg.maxMs >= minT && rg.minMs <= maxT);
  if (!matching.length) {
    return {
      count: 0,
      lat: new Float32Array(0),
      lon: new Float32Array(0),
      frp: new Float32Array(0),
      day: new Uint8Array(0),
      sat: new Uint8Array(0),
      dn: new Uint8Array(0),
      conf: new Uint8Array(0),
      ts: Date.now(),
    };
  }

  const chunks = await Promise.all(
    matching.map(
      (rg) =>
        new Promise<unknown[][]>((resolve, reject) => {
          parquetRead({
            file: handle.file,
            metadata: handle.meta,
            compressors,
            columns: ["date", "lat", "lon", "satellite", "daynight", "frp", "confidence", "counted"],
            rowStart: rg.rowStart,
            rowEnd: rg.rowEnd,
            onComplete: (rows: unknown[][]) => resolve(rows),
          }).catch(reject);
        }),
    ),
  );

  // First pass: count exact matching rows so we allocate tight TypedArrays once.
  let count = 0;
  for (const rows of chunks) {
    for (let i = 0; i < rows.length; i++) {
      const r = rows[i];
      if (r[7] === false) continue;
      const dt = r[0];
      if (!(dt instanceof Date)) continue;
      const ms = dt.getTime();
      if (ms < minT || ms > maxT) continue;
      if (encodeSat(r[3]) < 0) continue;
      count++;
    }
  }

  const lat = new Float32Array(count);
  const lon = new Float32Array(count);
  const frp = new Float32Array(count);
  const day = new Uint8Array(count);
  const sat = new Uint8Array(count);
  const dn = new Uint8Array(count);
  const conf = new Uint8Array(count);

  let k = 0;
  for (const rows of chunks) {
    for (let i = 0; i < rows.length; i++) {
      const r = rows[i];
      if (r[7] === false) continue;
      const dt = r[0];
      if (!(dt instanceof Date)) continue;
      const ms = dt.getTime();
      if (ms < minT || ms > maxT) continue;
      const sCode = encodeSat(r[3]);
      if (sCode < 0) continue;
      lat[k] = Number(r[1]);
      lon[k] = Number(r[2]);
      const f = Number(r[5]);
      frp[k] = Number.isFinite(f) && f >= 0 ? f : -1;
      day[k] = dt.getUTCDate();
      sat[k] = sCode;
      dn[k] = encodeDn(r[4]);
      conf[k] = encodeConf(r[6]);
      k++;
    }
  }

  return { count: k, lat, lon, frp, day, sat, dn, conf, ts: Date.now() };
}

async function getL1Month(l1: string, year: number, month: number): Promise<CompactMonthBuf> {
  const key = `${l1}:${year}-${month}`;
  const now = Date.now();
  const hit = monthBufCache.get(key);
  if (hit && now - hit.ts < MONTH_TTL_MS) return hit;

  let buf: CompactMonthBuf;
  try {
    const handle = await getL1Handle(l1, false);
    buf = await readMonthRows(handle, year, month);
  } catch {
    // Retry once in case the resolved Hugging Face CDN signed URL expired.
    l1HandleCache.delete(l1);
    const handle = await getL1Handle(l1, true);
    buf = await readMonthRows(handle, year, month);
  }

  if (monthBufCache.size >= 14) {
    const oldest = monthBufCache.keys().next().value;
    if (oldest) monthBufCache.delete(oldest);
  }
  monthBufCache.set(key, buf);
  return buf;
}

function parseBbox(raw: string | null): Bbox | null {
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

function bboxL1Regions(bb: Bbox, available: Set<string>): string[] {
  const [w, s, e, n] = bb;
  const seen = new Set<string>();
  const steps = 5;
  for (let iy = 0; iy <= steps; iy++) {
    const lat = s + ((n - s) * iy) / steps;
    for (let ix = 0; ix <= steps; ix++) {
      const lon = w + ((e - w) * ix) / steps;
      try {
        const l1 = latLngToCell(lat, lon, 1);
        if (available.has(l1)) seen.add(l1);
      } catch {
        /* ignore pole edge */
      }
    }
  }
  const cLat = (s + n) / 2;
  const cLon = (w + e) / 2;
  return [...seen]
    .sort((a, b) => {
      const [la, loa] = cellToLatLng(a);
      const [lb, lob] = cellToLatLng(b);
      return (la - cLat) ** 2 + (loa - cLon) ** 2 - ((lb - cLat) ** 2 + (lob - cLon) ** 2);
    })
    .slice(0, MAX_L1_PER_VIEW);
}

/** Deterministic uniform stride sampler (reproducible across reloads, preserves spatial spread). */
function stridePick<T>(arr: T[], maxCount: number): T[] {
  if (arr.length <= maxCount) return arr;
  if (maxCount <= 0) return [];
  const out: T[] = new Array(maxCount);
  const step = arr.length / maxCount;
  for (let i = 0; i < maxCount; i++) {
    out[i] = arr[Math.floor(i * step)];
  }
  return out;
}

export async function GET(req: Request) {
  const sp = new URL(req.url).searchParams;
  const year = Number(sp.get("year"));
  const month = Number(sp.get("month"));
  const bbox = parseBbox(sp.get("bbox"));

  if (
    !Number.isInteger(year) ||
    year < 2000 ||
    year > 2030 ||
    !Number.isInteger(month) ||
    month < 1 ||
    month > 12 ||
    !bbox
  ) {
    return NextResponse.json({ error: "invalid_params" }, { status: 400 });
  }

  const [w, s, e, n] = bbox;
  // Require close zoom so pixel queries stay focused on a local area (<= 8.5° x 6.5°).
  if (e - w > 8.5 || n - s > 6.5) {
    return NextResponse.json(
      { pixels: [], totalInView: 0, totalModis: 0, totalViirs: 0, subsampled: false, zoomRequired: true, nominalFootprint: true },
      { status: 200 },
    );
  }

  try {
    const index = await getHotspotsIndex();
    const l1s = bboxL1Regions(bbox, index);
    if (!l1s.length) {
      return NextResponse.json(
        { pixels: [], totalInView: 0, totalModis: 0, totalViirs: 0, subsampled: false, nominalFootprint: true },
        { status: 200, headers: { "Cache-Control": "public, max-age=1800" } },
      );
    }

    const buffers = await Promise.all(l1s.map((l1) => getL1Month(l1, year, month)));

    type Ref = { buf: CompactMonthBuf; idx: number };
    const modisRefs: Ref[] = [];
    const viirsRefs: Ref[] = [];

    for (const buf of buffers) {
      for (let i = 0; i < buf.count; i++) {
        const lat = buf.lat[i];
        const lon = buf.lon[i];
        if (lat < s || lat > n || lon < w || lon > e) continue;
        if (buf.sat[i] <= 1) modisRefs.push({ buf, idx: i });
        else viirsRefs.push({ buf, idx: i });
      }
    }

    const totalModis = modisRefs.length;
    const totalViirs = viirsRefs.length;
    const totalInView = totalModis + totalViirs;

    // Stratified selection mirroring pipeline/pixels.py: keep MODIS first so both sensors compare clearly.
    const pickedModis = stridePick(modisRefs, MAX_MODIS);
    const viirsBudget = Math.max(0, MAX_PIXELS - pickedModis.length);
    const pickedViirs = stridePick(viirsRefs, viirsBudget);
    const subsampled = pickedModis.length < totalModis || pickedViirs.length < totalViirs;

    const ymPrefix = `${year}-${pad2(month)}-`;
    const toDetection = ({ buf, idx }: Ref): PixelDetection => {
      const sCode = buf.sat[idx];
      const isModis = sCode <= 1;
      const f = buf.frp[idx];
      return {
        lon: Math.round(buf.lon[idx] * 10000) / 10000,
        lat: Math.round(buf.lat[idx] * 10000) / 10000,
        sensor: isModis ? "MODIS" : "VIIRS",
        sat: SAT_LIST[sCode] ?? null,
        date: `${ymPrefix}${pad2(buf.day[idx] || 1)}`,
        dn: DN_LIST[buf.dn[idx]] ?? null,
        scan_km: isModis ? 1 : 0.375,
        track_km: isModis ? 1 : 0.375,
        frp: f >= 0 ? Math.round(f * 10) / 10 : null,
        conf: CONF_LIST[buf.conf[idx]] ?? null,
      };
    };

    const pixels: PixelDetection[] = [
      ...pickedModis.map(toDetection),
      ...pickedViirs.map(toDetection),
    ];

    return NextResponse.json(
      { pixels, totalInView, totalModis, totalViirs, subsampled, nominalFootprint: true },
      { status: 200, headers: { "Cache-Control": "public, max-age=1800, s-maxage=43200" } },
    );
  } catch {
    return NextResponse.json({ error: "upstream_unreachable" }, { status: 502 });
  }
}
