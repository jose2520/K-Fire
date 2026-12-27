/**
 * Typed client-side loaders for the static data contract in /public/data.
 *
 * Missing files resolve to { status: "missing" } so the UI can show an explicit
 * empty state. No value is ever invented here.
 */
import {
  normCellRow,
  normClimate,
  normForecast,
  normMonthly,
  normOni,
  normPixelIndex,
  normPixels,
  normRanking,
  normValidation,
  normWind,
} from "./contract";
import {
  computeClimatology,
  computeGlobalEnso,
  fetchGlobalCells,
  fetchGlobalMonthly,
  fetchGlobalOutlook,
  fetchGlobalPixels,
  fetchGlobalRegions,
  type GlobalCellsPayload,
  type GlobalOutlookItem,
  type GlobalPixelsPayload,
} from "./global";
import type {
  Bbox,
  CellRow,
  ClimateLink,
  ClimatologyRow,
  Forecast,
  FsiCluster,
  LoadResult,
  Meta,
  MonthlyRow,
  OniRow,
  PixelDetection,
  PixelIndexEntry,
  Region,
  Validation,
  WindRow,
} from "./types";

/**
 * Fixture mode is a development aid only. The NODE_ENV check makes it
 * impossible to enable in a production build, even if the env var leaks.
 */
export const USE_FIXTURE =
  process.env.NODE_ENV !== "production" && process.env.NEXT_PUBLIC_USE_FIXTURE === "1";

const cache = new Map<string, Promise<LoadResult<unknown>>>();

async function fetchJson<T>(path: string): Promise<LoadResult<T>> {
  try {
    const res = await fetch(path, { cache: "force-cache" });
    if (res.status === 404) return { status: "missing" };
    if (!res.ok) return { status: "error", message: `HTTP ${res.status} for ${path}` };
    const text = await res.text();
    try {
      return { status: "ok", data: JSON.parse(text) as T };
    } catch {
      return { status: "error", message: `Invalid JSON in ${path}` };
    }
  } catch (err) {
    return { status: "error", message: err instanceof Error ? err.message : String(err) };
  }
}

async function fromFixture<T>(pick: (f: typeof import("../../fixtures/synthetic")) => T | null): Promise<LoadResult<T>> {
  // Statically dead in production builds, so the fixture is never bundled there.
  if (process.env.NODE_ENV !== "production") {
    const f = await import("../../fixtures/synthetic");
    const data = pick(f);
    return data == null ? { status: "missing" } : { status: "ok", data };
  }
  return { status: "missing" };
}

/** Apply a contract normalizer; a file that normalizes to nothing counts as missing. */
function mapped<T>(p: Promise<LoadResult<unknown>>, norm: (raw: unknown) => T | null): Promise<LoadResult<T>> {
  return p.then((r) => {
    if (r.status !== "ok") return r;
    const data = norm(r.data);
    if (data == null || (Array.isArray(data) && data.length === 0)) return { status: "missing" };
    return { status: "ok", data };
  });
}

function cached<T>(key: string, load: () => Promise<LoadResult<T>>): Promise<LoadResult<T>> {
  let p = cache.get(key);
  if (!p) {
    p = load();
    cache.set(key, p);
  }
  return p as Promise<LoadResult<T>>;
}

const safeId = (id: string) => encodeURIComponent(id);
const regionMap = new Map<string, Region>();

export function getLoadedRegion(regionId: string): Region | undefined {
  return regionMap.get(regionId);
}

export function loadRegions(): Promise<LoadResult<Region[]>> {
  return cached("regions", async () => {
    const localRes = USE_FIXTURE ? await fromFixture((f) => f.fixtureRegions) : await fetchJson<Region[]>("/data/regions.json");
    if (localRes.status !== "ok") return localRes;
    const local: Region[] = localRes.data.map((r) => ({
      ...r,
      origin: "kfire" as const,
      kind: r.id === r.country ? "country" : r.id.startsWith("DEMO-") ? "demo" : "admin1",
    }));
    const globalList = USE_FIXTURE ? [] : await fetchGlobalRegions();
    const merged = [...local, ...globalList];
    regionMap.clear();
    for (const r of merged) regionMap.set(r.id, r);
    return { status: "ok" as const, data: merged };
  });
}

async function resolveRegion(regionId: string): Promise<Region | undefined> {
  const hit = regionMap.get(regionId);
  if (hit) return hit;
  const all = await loadRegions();
  if (all.status === "ok") return regionMap.get(regionId);
  return undefined;
}

export function loadMonthly(regionId: string): Promise<LoadResult<MonthlyRow[]>> {
  return cached(`monthly:${regionId}`, async () => {
    if (USE_FIXTURE) return mapped(fromFixture((f) => f.fixtureMonthly(regionId)), normMonthly);
    const r = await resolveRegion(regionId);
    if (r?.origin === "global") return fetchGlobalMonthly(r);
    return mapped(fetchJson<unknown>(`/data/monthly/${safeId(regionId)}.json`), normMonthly);
  });
}

export function loadClimatology(regionId: string): Promise<LoadResult<ClimatologyRow[]>> {
  return cached(`clim:${regionId}`, async () => {
    if (USE_FIXTURE) return fromFixture((f) => f.fixtureClimatology(regionId));
    const r = await resolveRegion(regionId);
    if (r?.origin === "global") {
      const m = await loadMonthly(regionId);
      if (m.status !== "ok") return m;
      return { status: "ok" as const, data: computeClimatology(m.data) };
    }
    return fetchJson<ClimatologyRow[]>(`/data/climatology/${safeId(regionId)}.json`);
  });
}

export function loadValidation(): Promise<LoadResult<Validation>> {
  return cached("validation", () =>
    mapped(USE_FIXTURE ? fromFixture((f) => f.fixtureValidation) : fetchJson<unknown>("/data/validation.json"), normValidation),
  );
}

export function loadMeta(): Promise<LoadResult<Meta>> {
  return cached("meta", () =>
    USE_FIXTURE ? fromFixture((f) => f.fixtureMeta) : fetchJson<Meta>("/data/meta.json"),
  );
}

/**
 * Compact cells format written by the pipeline:
 * { year, cell_size, cells: [[lon_center, lat_center, region_index, month, value, month, value, ...], ...] }
 */
interface CompactCells {
  year?: number;
  cell_size?: number;
  cells: number[][];
}

function expandCompactCells(c: CompactCells, year: number): CellRow[] {
  const y = c.year ?? year;
  const out: CellRow[] = [];
  for (const row of c.cells) {
    const [lon, lat] = row;
    const cell = `0.1_${lon.toFixed(2)}_${lat.toFixed(2)}`;
    for (let i = 3; i + 1 < row.length; i += 2) {
      out.push({ cell, lat, lon, year: y, month: row[i], harmonized: row[i + 1] });
    }
  }
  return out;
}

export function loadCells(regionId: string, year: number): Promise<LoadResult<CellRow[]>> {
  return cached(`cells:${regionId}:${year}`, () =>
    USE_FIXTURE
      ? fromFixture((f) => f.fixtureCells(regionId, year))
      : fetchJson<CellRow[] | CompactCells>(`/data/cells/${safeId(regionId)}/${year}.json`).then((r) => {
          if (r.status !== "ok") return r;
          if (Array.isArray(r.data)) return { status: "ok" as const, data: r.data.map(normCellRow) };
          if (r.data && Array.isArray(r.data.cells)) return { status: "ok" as const, data: expandCompactCells(r.data, year) };
          return { status: "ok" as const, data: [] };
        }),
  );
}

export function loadGlobalCells(
  year: number,
  month: number,
  opts?: { kind?: string; id?: string; bbox?: Bbox | null; viewport?: Bbox | null },
): Promise<LoadResult<GlobalCellsPayload>> {
  return fetchGlobalCells(year, month, opts);
}

export function loadGlobalPixels(
  year: number,
  month: number,
  bbox: Bbox,
): Promise<LoadResult<GlobalPixelsPayload>> {
  return fetchGlobalPixels(year, month, bbox);
}

/* ---------- Report-alignment files (optional; missing -> empty state) ---------- */

const pad2 = (m: number) => String(m).padStart(2, "0");

/** ranking/{country}/{year}-{month}.json (month zero-padded, e.g. 2026-03). */
export function rankingPath(country: string, year: number, month: number) {
  return `/data/ranking/${safeId(country)}/${year}-${pad2(month)}.json`;
}

export function loadRanking(country: string, year: number, month: number): Promise<LoadResult<FsiCluster[]>> {
  return cached(`ranking:${country}:${year}-${month}`, async () => {
    if (USE_FIXTURE) return mapped(fromFixture((f) => f.fixtureRanking(country, year, month)), normRanking);
    const r = await mapped(fetchJson<unknown>(rankingPath(country, year, month)), normRanking);
    // Tolerate an unpadded month in the file name (2026-3.json).
    if (r.status === "missing" && month < 10)
      return mapped(fetchJson<unknown>(`/data/ranking/${safeId(country)}/${year}-${month}.json`), normRanking);
    return r;
  });
}

export function loadForecast(regionId: string): Promise<LoadResult<Forecast>> {
  return cached(`forecast:${regionId}`, () =>
    mapped(
      USE_FIXTURE ? fromFixture((f) => f.fixtureForecast(regionId)) : fetchJson<unknown>(`/data/forecast/${safeId(regionId)}.json`),
      normForecast,
    ),
  );
}

export function loadOni(): Promise<LoadResult<OniRow[]>> {
  return cached("oni", () => mapped(USE_FIXTURE ? fromFixture((f) => f.fixtureOni) : fetchJson<unknown>("/data/oni.json"), normOni));
}

export function loadClimate(regionId: string): Promise<LoadResult<ClimateLink>> {
  return cached(`climate:${regionId}`, async () => {
    if (USE_FIXTURE) return mapped(fromFixture((f) => f.fixtureClimate(regionId)), normClimate);
    const r = await resolveRegion(regionId);
    if (r?.origin === "global") {
      const [mRes, oRes] = await Promise.all([loadMonthly(regionId), loadOni()]);
      if (mRes.status !== "ok" || oRes.status !== "ok") return { status: "missing" as const };
      const enso = computeGlobalEnso(mRes.data, oRes.data);
      return enso ? { status: "ok" as const, data: { enso, wind: [] } } : { status: "missing" as const };
    }
    return mapped(fetchJson<unknown>(`/data/climate/${safeId(regionId)}.json`), normClimate);
  });
}

export function loadGlobalOutlook(regionId: string): Promise<LoadResult<GlobalOutlookItem[]>> {
  return cached(`global-outlook:${regionId}`, async () => {
    const r = await resolveRegion(regionId);
    if (!r || r.origin !== "global") return { status: "missing" as const };
    return fetchGlobalOutlook(r);
  });
}

export function loadWind(country: string, year: number): Promise<LoadResult<WindRow[]>> {
  return cached(`wind:${country}:${year}`, () =>
    mapped(
      USE_FIXTURE ? fromFixture((f) => f.fixtureWind(country, year)) : fetchJson<unknown>(`/data/wind/${safeId(country)}/${year}.json`),
      normWind,
    ),
  );
}

/* ---------- Sensor footprints (optional demo regions) ---------- */

export function loadPixelIndex(): Promise<LoadResult<PixelIndexEntry[]>> {
  return cached("pixels:index", () =>
    mapped(USE_FIXTURE ? fromFixture((f) => f.fixturePixelIndex) : fetchJson<unknown>("/data/pixels/index.json"), normPixelIndex),
  );
}

/** pixels/{region_id}/{YYYY}-{MM}.json */
export function pixelsPath(regionId: string, year: number, month: number) {
  return `/data/pixels/${safeId(regionId)}/${year}-${pad2(month)}.json`;
}

export function loadPixels(regionId: string, year: number, month: number): Promise<LoadResult<PixelDetection[]>> {
  return cached(`pixels:${regionId}:${year}-${month}`, () =>
    mapped(
      USE_FIXTURE ? fromFixture((f) => f.fixturePixels(regionId, year, month)) : fetchJson<unknown>(pixelsPath(regionId, year, month)),
      normPixels,
    ),
  );
}
