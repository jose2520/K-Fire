/**
 * Global Harmonization Adapter (open Apache 2.0 Fire Harmony / NASA FIRMS catalog).
 *
 * Keeps Colombia ("CO", "CO-*", "DEMO-SNSM") on K-Fire's native high-resolution pipeline
 * while enabling seamless global search, filtering, and 26-year burning calendars for
 * every other country, state/province, and continent on Earth — with zero invented values.
 */
import { classifyZ } from "./contract";
import { BASELINE } from "./series";
import type { Bbox, CellRow, ClimatologyRow, EnsoLink, GlobalPlaceRow, LoadResult, MonthlyRow, OniRow, PixelDetection, Region } from "./types";

/** ISO-3 -> ISO-2 table for major countries (used for flag emojis and Intl.DisplayNames). */
const ISO3_TO_ISO2: Record<string, string> = {
  AFG: "AF", AGO: "AO", ALB: "AL", ARE: "AE", ARG: "AR", ARM: "AM", AUS: "AU", AUT: "AT", AZE: "AZ",
  BDI: "BI", BEL: "BE", BEN: "BJ", BFA: "BF", BGD: "BD", BGR: "BG", BHS: "BS", BIH: "BA", BLR: "BY",
  BLZ: "BZ", BOL: "BO", BRA: "BR", BRN: "BN", BTN: "BT", BWA: "BW", CAF: "CF", CAN: "CA", CHE: "CH",
  CHL: "CL", CHN: "CN", CIV: "CI", CMR: "CM", COD: "CD", COG: "CG", COL: "CO", COM: "KM", CPV: "CV",
  CRI: "CR", CUB: "CU", CYP: "CY", CZE: "CZ", DEU: "DE", DJI: "DJ", DNK: "DK", DOM: "DO", DZA: "DZ",
  ECU: "EC", EGY: "EG", ERI: "ER", ESP: "ES", EST: "EE", ETH: "ET", FIN: "FI", FJI: "FJ", FRA: "FR",
  GAB: "GA", GBR: "GB", GEO: "GE", GHA: "GH", GIN: "GN", GMB: "GM", GNB: "GW", GNQ: "GQ", GRC: "GR",
  GTM: "GT", GUY: "GY", HND: "HN", HRV: "HR", HTI: "HT", HUN: "HU", IDN: "ID", IND: "IN", IRL: "IE",
  IRN: "IR", IRQ: "IQ", ISL: "IS", ISR: "IL", ITA: "IT", JAM: "JM", JOR: "JO", JPN: "JP", KAZ: "KZ",
  KEN: "KE", KGZ: "KG", KHM: "KH", KOR: "KR", KWT: "KW", LAO: "LA", LBN: "LB", LBR: "LR", LBY: "LY",
  LKA: "LK", LSO: "LS", LTU: "LT", LUX: "LU", LVA: "LV", MAR: "MA", MDA: "MD", MDG: "MG", MEX: "MX",
  MKD: "MK", MLI: "ML", MMR: "MM", MNE: "ME", MNG: "MN", MOZ: "MZ", MRT: "MR", MWI: "MW", MYS: "MY",
  NAM: "NA", NCL: "NC", NER: "NE", NGA: "NG", NIC: "NI", NLD: "NL", NOR: "NO", NPL: "NP", NZL: "NZ",
  OMN: "OM", PAK: "PK", PAN: "PA", PER: "PE", PHL: "PH", PNG: "PG", POL: "PL", PRI: "PR", PRK: "KP",
  PRT: "PT", PRY: "PY", PSE: "PS", QAT: "QA", ROU: "RO", RUS: "RU", RWA: "RW", SAU: "SA", SDN: "SD",
  SEN: "SN", SGP: "SG", SLB: "SB", SLE: "SL", SLV: "SV", SOM: "SO", SRB: "RS", SSD: "SS", SUR: "SR",
  SVK: "SK", SVN: "SI", SWE: "SE", SWZ: "SZ", SYR: "SY", TCD: "TD", TGO: "TG", THA: "TH", TJK: "TJ",
  TKM: "TM", TLS: "TL", TTO: "TT", TUN: "TN", TUR: "TR", TWN: "TW", TZA: "TZ", UGA: "UG", UKR: "UA",
  URY: "UY", USA: "US", UZB: "UZ", VEN: "VE", VNM: "VN", VUT: "VU", YEM: "YE", ZAF: "ZA", ZMB: "ZM",
  ZWE: "ZW",
};

const SHORT_NAMES: Record<string, string> = {
  "Dem. Rep. Congo": "DR Congo",
  "Central African Rep.": "Central African Republic",
  "Dominican Rep.": "Dominican Republic",
  "Eq. Guinea": "Equatorial Guinea",
  "S. Sudan": "South Sudan",
  "United States of America": "United States",
  "Bosnia and Herz.": "Bosnia and Herzegovina",
  "Solomon Is.": "Solomon Islands",
  "W. Sahara": "Western Sahara",
};

const displayNamesCache = new Map<string, Intl.DisplayNames | null>();

function getDisplayNames(lang: "en" | "es"): Intl.DisplayNames | null {
  if (displayNamesCache.has(lang)) return displayNamesCache.get(lang) ?? null;
  try {
    const dn = new Intl.DisplayNames([lang], { type: "region" });
    displayNamesCache.set(lang, dn);
    return dn;
  } catch {
    displayNamesCache.set(lang, null);
    return null;
  }
}

export function iso2Of(code: string): string | null {
  const u = code.toUpperCase();
  if (/^[A-Z]{2}$/.test(u)) return u;
  return ISO3_TO_ISO2[u] ?? null;
}

export function countryFlag(code: string): string {
  if (code === "WORLD") return "🌍";
  if (code === "CONTINENT") return "🧭";
  const iso2 = iso2Of(code);
  if (!iso2) return "🌐";
  return String.fromCodePoint(...[...iso2].map((ch) => 0x1f1e6 + ch.charCodeAt(0) - 65));
}

export function countryLabel(code: string, lang: "en" | "es", fallback?: string): string {
  if (code === "WORLD") return lang === "es" ? "Mundo (Global)" : "World (Global)";
  if (code === "CONTINENT") return lang === "es" ? "Continentes" : "Continents";
  const iso2 = iso2Of(code);
  if (iso2) {
    const localized = getDisplayNames(lang)?.of(iso2);
    if (localized && localized !== iso2) return localized;
  }
  if (fallback) return SHORT_NAMES[fallback] ?? fallback;
  return code;
}

interface RawGlobalArea {
  kind: "continent" | "country" | "state";
  id: string;
  name: string;
  country_iso3: string | null;
  lat: number;
  lon: number;
  cells: number;
  area_km2: number;
}

export interface GlobalOutlookItem {
  lead: number;
  issue_yr: number;
  issue_mo: number;
  target_yr: number;
  target_mo: number;
  p: number;
  p_clim: number;
  bss: number;
  bss_clim: number;
  n_tested: number;
}

interface RawGlobalSeries {
  kind: string;
  id: string;
  ym: number[];
  h: (number | null)[];
  modis: (number | null)[];
  t: number[];
  a: number[];
  s: number[];
  n: number[];
  j: number[];
  src: number[];
  outlook?: GlobalOutlookItem[];
}

function cleanName(name: string): string {
  for (const [k, v] of Object.entries(SHORT_NAMES)) {
    if (name === k) return v;
    if (name.endsWith(`, ${k}`)) return `${name.slice(0, -k.length)}${v}`;
  }
  return name;
}

function approxBbox(lat: number, lon: number, areaKm2: number, kind: string): Bbox {
  if (kind === "world") return [-175, -58, 175, 72];
  const rKm = Math.sqrt(Math.max(400, areaKm2 || 15000) / Math.PI);
  const maxDeg = kind === "continent" ? 32 : kind === "country" ? 22 : 8;
  const minDeg = kind === "country" ? 1.2 : 0.45;
  const dLat = Math.max(minDeg, Math.min(maxDeg, (rKm / 111.32) * 1.15));
  const cosLat = Math.max(0.22, Math.cos((lat * Math.PI) / 180));
  const dLon = Math.max(minDeg, Math.min(maxDeg * 1.4, dLat / cosLat));
  return [
    Math.max(-179.5, Number((lon - dLon).toFixed(2))),
    Math.max(-84, Number((lat - dLat).toFixed(2))),
    Math.min(179.5, Number((lon + dLon).toFixed(2))),
    Math.min(84, Number((lat + dLat).toFixed(2))),
  ];
}

export const webKey = (id: string) => id.replace(/[^A-Za-z0-9_-]/g, "_");

let globalAreasPromise: Promise<Region[]> | null = null;

/**
 * Load all global harmonized places (excluding Colombia so Colombia stays on K-Fire's native HD dataset).
 * Resolves to [] if offline so K-Fire's local Colombia dataset still loads smoothly.
 */
export function fetchGlobalRegions(): Promise<Region[]> {
  if (!globalAreasPromise) {
    globalAreasPromise = fetch("/api/global/areas.json")
      .then(async (r) => {
        if (!r.ok) return [];
        const raw = (await r.json()) as RawGlobalArea[];
        if (!Array.isArray(raw)) return [];

        const countryNames = new Map<string, string>();
        for (const a of raw) {
          if (a.kind === "country") countryNames.set(a.id, cleanName(a.name));
        }

        const out: Region[] = [
          {
            id: "WORLD",
            name: "World",
            country: "WORLD",
            bbox: [-175, -58, 175, 72],
            kind: "world",
            origin: "global",
            lat: 12,
            lon: 0,
            area_km2: 148940000,
            global_kind: "world",
            global_id: "WORLD",
          },
        ];

        for (const a of raw) {
          // Skip Antarctica (zero vegetation fire) and Colombia (served by K-Fire native HD pipeline).
          if (a.id === "Antarctica") continue;
          if (a.kind === "country" && a.id === "COL") continue;
          if (a.kind === "state" && a.country_iso3 === "COL") continue;
          if (!Number.isFinite(a.lat) || !Number.isFinite(a.lon)) continue;

          const isContinent = a.kind === "continent";
          const code = isContinent ? "CONTINENT" : (a.country_iso3 ?? a.id);
          const id = isContinent ? `CONT-${webKey(a.id)}` : a.id;
          const cname = cleanName(a.name);
          const stateShort = a.kind === "state" && cname.includes(", ") ? cname.slice(0, cname.lastIndexOf(", ")) : cname;

          out.push({
            id,
            name: stateShort,
            country: code,
            country_name: isContinent ? "Continents" : countryNames.get(code) ?? code,
            bbox: approxBbox(a.lat, a.lon, a.area_km2, a.kind),
            kind: a.kind,
            origin: "global",
            lat: a.lat,
            lon: a.lon,
            area_km2: a.area_km2,
            global_kind: a.kind,
            global_id: a.id,
          });
        }
        return out;
      })
      .catch(() => []);
  }
  return globalAreasPromise;
}

function quantile(sorted: number[], p: number): number | null {
  if (sorted.length === 0) return null;
  const idx = (sorted.length - 1) * p;
  const lo = Math.floor(idx);
  const hi = Math.ceil(idx);
  if (lo === hi) return sorted[lo];
  return sorted[lo] + (sorted[hi] - sorted[lo]) * (idx - lo);
}

/** Deterministic climatology over BASELINE (2003–2022) per calendar month. */
export function computeClimatology(rows: MonthlyRow[]): ClimatologyRow[] {
  const out: ClimatologyRow[] = [];
  for (let m = 1; m <= 12; m++) {
    const vals = rows
      .filter((r) => r.month === m && r.year >= BASELINE[0] && r.year <= BASELINE[1] && r.harmonized != null)
      .map((r) => r.harmonized as number)
      .sort((a, b) => a - b);
    const n = vals.length;
    const mean = n > 0 ? vals.reduce((s, x) => s + x, 0) / n : null;
    out.push({
      month: m,
      median: quantile(vals, 0.5),
      p10: quantile(vals, 0.1),
      p90: quantile(vals, 0.9),
      mean,
      n_years: n,
    });
  }
  return out;
}

/** Convert an open global Fire Harmony monthly file into K-Fire's MonthlyRow[] contract, adding HFAI z on log1p. */
export function convertGlobalSeries(raw: RawGlobalSeries): MonthlyRow[] {
  const n = raw.ym?.length ?? 0;
  const rows: MonthlyRow[] = [];
  for (let i = 0; i < n; i++) {
    const ym = raw.ym[i];
    const year = Math.floor(ym / 100);
    const month = ym % 100;
    const src = raw.src[i] ?? 3;
    const unknown = src === 3;
    const t = raw.t[i] ?? 0;
    const a = raw.a[i] ?? 0;
    const s = raw.s[i] ?? 0;
    const n20 = raw.n[i] ?? 0;
    const j21 = raw.j[i] ?? 0;
    const modisTotal = t + a;
    const viirsTotal = s + n20 + j21;
    const h = unknown ? null : (raw.h[i] ?? 0);

    const raw_modis = unknown ? null : year < 2012 || modisTotal > 0 ? modisTotal : null;
    const raw_viirs = unknown || year < 2012 ? null : viirsTotal;
    const source =
      src === 0 ? "VIIRS_NOAA20_EQ" : src === 1 ? "MODIS_TERRA_AQUA" : src === 2 ? "MODIS_TERRA" : null;
    const regime = src === 2 ? "R1" : src === 1 ? "R2" : src === 0 ? "R3" : null;
    const factor =
      !unknown && h != null && raw_modis != null && raw_modis > 0 && year < 2012 ? Number((h / raw_modis).toFixed(3)) : null;

    rows.push({
      year,
      month,
      raw_modis,
      raw_viirs,
      harmonized: h,
      harmonized_p5: null,
      harmonized_p95: null,
      source,
      factor,
      regime,
    });
  }

  // Compute exact HFAI z per calendar month on log(1 + X) against 2003–2022 baseline (Eq. 4).
  const stats = new Map<number, { mean: number; std: number }>();
  for (let m = 1; m <= 12; m++) {
    const base = rows
      .filter((r) => r.month === m && r.year >= BASELINE[0] && r.year <= BASELINE[1] && r.harmonized != null)
      .map((r) => Math.log1p(Math.max(0, r.harmonized as number)));
    if (base.length >= 5) {
      const mean = base.reduce((acc, x) => acc + x, 0) / base.length;
      const variance = base.reduce((acc, x) => acc + (x - mean) ** 2, 0) / base.length;
      stats.set(m, { mean, std: Math.sqrt(variance) });
    }
  }
  for (const r of rows) {
    const st = stats.get(r.month);
    if (st && r.harmonized != null) {
      const z = (Math.log1p(Math.max(0, r.harmonized)) - st.mean) / (st.std + 1e-5);
      r.z = Math.round(z * 1000) / 1000;
      r.z_class = classifyZ(r.z);
    } else {
      r.z = null;
      r.z_class = null;
    }
  }

  return rows;
}

/** Abramowitz & Stegun 7.1.26 complementary error function for two-tailed p-value. */
function erfcApprox(x: number): number {
  const z = Math.abs(x);
  const t = 1 / (1 + 0.3275911 * z);
  const poly =
    t *
    (0.254829592 +
      t * (-0.284496736 + t * (1.421413741 + t * (-1.453152027 + t * 1.061405429))));
  const res = poly * Math.exp(-z * z);
  return x >= 0 ? res : 2 - res;
}

/**
 * Deterministic Ocean–Climate (ENSO) correlation computed directly from real NOAA ONI
 * (`oni.json`) and a region's real monthly HFAI `z` series across lags 0–6 months.
 */
export function computeGlobalEnso(monthly: MonthlyRow[], oni: OniRow[]): EnsoLink | null {
  const oniMap = new Map<number, OniRow>();
  for (const o of oni) {
    if (o.oni != null) oniMap.set(o.year * 12 + (o.month - 1), o);
  }
  const zRows = monthly.filter((r) => r.z != null && Number.isFinite(r.z));
  if (zRows.length < 36) return null;

  let best: { lag: number; r: number; n: number; pairs: { z: number; phase: OniRow["phase"] }[] } | null = null;
  for (let lag = 0; lag <= 6; lag++) {
    const pairs: { x: number; z: number; phase: OniRow["phase"] }[] = [];
    for (const row of zRows) {
      const o = oniMap.get(row.year * 12 + (row.month - 1) - lag);
      if (o && o.oni != null) pairs.push({ x: o.oni, z: row.z as number, phase: o.phase });
    }
    if (pairs.length < 36) continue;
    const n = pairs.length;
    let mx = 0;
    let mz = 0;
    for (const p of pairs) {
      mx += p.x;
      mz += p.z;
    }
    mx /= n;
    mz /= n;
    let sxy = 0;
    let sxx = 0;
    let szz = 0;
    for (const p of pairs) {
      const dx = p.x - mx;
      const dz = p.z - mz;
      sxy += dx * dz;
      sxx += dx * dx;
      szz += dz * dz;
    }
    const denom = Math.sqrt(sxx * szz);
    if (!(denom > 0)) continue;
    const r = Math.max(-0.9999, Math.min(0.9999, sxy / denom));
    if (!best || Math.abs(r) > Math.abs(best.r)) {
      best = { lag, r, n, pairs: pairs.map((p) => ({ z: p.z, phase: p.phase })) };
    }
  }
  if (!best) return null;

  const df = best.n - 2;
  const tStat = Math.abs(best.r) * Math.sqrt(df / Math.max(1e-12, 1 - best.r * best.r));
  const zNorm = (tStat * (1 - 1 / (4 * df))) / Math.sqrt(1 + (tStat * tStat) / (2 * df));
  const pVal = Math.max(0, Math.min(1, erfcApprox(zNorm / Math.SQRT2)));

  const meanOf = (phase: OniRow["phase"]): number | null => {
    const vals = best!.pairs.filter((p) => p.phase === phase).map((p) => p.z);
    if (!vals.length) return null;
    return Math.round((vals.reduce((a, b) => a + b, 0) / vals.length) * 1000) / 1000;
  };

  return {
    best_lag: best.lag,
    r: Math.round(best.r * 1000) / 1000,
    p: Math.round(pVal * 10000) / 10000,
    n: best.n,
    mean_z_el_nino: meanOf("el_nino"),
    mean_z_la_nina: meanOf("la_nina"),
    mean_z_neutral: meanOf("neutral"),
  };
}

const globalRawCache = new Map<string, Promise<LoadResult<RawGlobalSeries>>>();

function fetchGlobalRawSeries(region: Region): Promise<LoadResult<RawGlobalSeries>> {
  const kind = region.global_kind ?? "country";
  const gid = region.global_id ?? region.id;
  const cacheKey = `${kind}:${gid}`;
  let p = globalRawCache.get(cacheKey);
  if (!p) {
    p = fetch(`/api/global/web/series/${encodeURIComponent(kind)}/${encodeURIComponent(webKey(gid))}.json`)
      .then(async (res): Promise<LoadResult<RawGlobalSeries>> => {
        if (res.status === 404) return { status: "missing" };
        if (!res.ok) return { status: "error", message: `HTTP ${res.status}` };
        const raw = (await res.json()) as RawGlobalSeries;
        return { status: "ok", data: raw };
      })
      .catch((err): LoadResult<RawGlobalSeries> => ({
        status: "error",
        message: err instanceof Error ? err.message : String(err),
      }));
    globalRawCache.set(cacheKey, p);
  }
  return p;
}

const globalSeriesCache = new Map<string, Promise<LoadResult<MonthlyRow[]>>>();

export function fetchGlobalMonthly(region: Region): Promise<LoadResult<MonthlyRow[]>> {
  const kind = region.global_kind ?? "country";
  const gid = region.global_id ?? region.id;
  const cacheKey = `${kind}:${gid}`;
  let p = globalSeriesCache.get(cacheKey);
  if (!p) {
    p = fetchGlobalRawSeries(region).then((res): LoadResult<MonthlyRow[]> => {
      if (res.status !== "ok") return res;
      const rows = convertGlobalSeries(res.data);
      return rows.length ? { status: "ok", data: rows } : { status: "missing" };
    });
    globalSeriesCache.set(cacheKey, p);
  }
  return p;
}

export function fetchGlobalOutlook(region: Region): Promise<LoadResult<GlobalOutlookItem[]>> {
  return fetchGlobalRawSeries(region).then((res): LoadResult<GlobalOutlookItem[]> => {
    if (res.status !== "ok") return res;
    const list = Array.isArray(res.data.outlook) ? res.data.outlook : [];
    return list.length ? { status: "ok", data: list } : { status: "missing" };
  });
}

export interface GlobalCellsPayload {
  cells: CellRow[];
  cellSize: number;
  fitBbox: Bbox | null;
  mode?: "viewport-l5" | "full-l5" | "full-l4";
}

export interface GlobalPixelsPayload {
  pixels: PixelDetection[];
  totalInView: number;
  totalModis: number;
  totalViirs: number;
  subsampled: boolean;
  zoomRequired?: boolean;
  nominalFootprint?: boolean;
}

const globalCellsCache = new Map<string, Promise<LoadResult<GlobalCellsPayload>>>();
const globalPixelsCache = new Map<string, Promise<LoadResult<GlobalPixelsPayload>>>();

/**
 * Load harmonized global spatial squares (0.15° HD L5 with 2003–2022 baseline medians for
 * countries/states & zoomed-in viewports, 0.35° L4 for global/continental overviews) + mainland fitBbox.
 */
export function fetchGlobalCells(
  year: number,
  month: number,
  opts?: { kind?: string; id?: string; bbox?: Bbox | null; viewport?: Bbox | null },
): Promise<LoadResult<GlobalCellsPayload>> {
  const kind = opts?.kind ?? "world";
  const id = opts?.id ?? "";
  const vKey = opts?.viewport ? opts.viewport.map((v) => v.toFixed(1)).join(",") : "FULL";
  const cacheKey = `${year}-${month}:${kind}:${id}:${vKey}`;
  let p = globalCellsCache.get(cacheKey);
  if (!p) {
    const qs = new URLSearchParams({ v: "3", year: String(year), month: String(month), kind });
    if (id) qs.set("id", id);
    if (opts?.viewport) qs.set("viewport", opts.viewport.map((v) => v.toFixed(3)).join(","));
    p = fetch(`/api/global-cells?${qs.toString()}`)
      .then(async (res): Promise<LoadResult<GlobalCellsPayload>> => {
        if (res.status === 404) return { status: "missing" };
        if (!res.ok) return { status: "error", message: `HTTP ${res.status}` };
        const raw = (await res.json()) as GlobalCellsPayload | CellRow[];
        if (Array.isArray(raw)) return { status: "ok", data: { cells: raw, cellSize: 0.35, fitBbox: null } };
        return {
          status: "ok",
          data: {
            cells: Array.isArray(raw.cells) ? raw.cells : [],
            cellSize: typeof raw.cellSize === "number" ? raw.cellSize : 0.35,
            fitBbox: raw.fitBbox ?? null,
            mode: raw.mode,
          },
        };
      })
      .catch((err): LoadResult<GlobalCellsPayload> => ({
        status: "error",
        message: err instanceof Error ? err.message : String(err),
      }));
    if (globalCellsCache.size > 60) {
      const oldest = globalCellsCache.keys().next().value;
      if (oldest) globalCellsCache.delete(oldest);
    }
    globalCellsCache.set(cacheKey, p);
  }
  return p;
}

/**
 * Load real MODIS (~1 km) and VIIRS (375 m) pixel footprints for any zoomed-in viewport
 * worldwide from the open Apache 2.0 Fire Harmony / NASA FIRMS Parquet archive.
 */
export function fetchGlobalPixels(
  year: number,
  month: number,
  bbox: Bbox,
): Promise<LoadResult<GlobalPixelsPayload>> {
  const bKey = bbox.map((v) => v.toFixed(2)).join(",");
  const cacheKey = `${year}-${month}:${bKey}`;
  let p = globalPixelsCache.get(cacheKey);
  if (!p) {
    const qs = new URLSearchParams({
      year: String(year),
      month: String(month),
      bbox: bbox.map((v) => v.toFixed(3)).join(","),
    });
    p = fetch(`/api/global-pixels?${qs.toString()}`)
      .then(async (res): Promise<LoadResult<GlobalPixelsPayload>> => {
        if (res.status === 404) return { status: "missing" };
        if (!res.ok) return { status: "error", message: `HTTP ${res.status}` };
        const raw = (await res.json()) as GlobalPixelsPayload;
        return {
          status: "ok",
          data: {
            pixels: Array.isArray(raw.pixels) ? raw.pixels : [],
            totalInView: raw.totalInView ?? 0,
            totalModis: raw.totalModis ?? 0,
            totalViirs: raw.totalViirs ?? 0,
            subsampled: Boolean(raw.subsampled),
            zoomRequired: raw.zoomRequired,
            nominalFootprint: raw.nominalFootprint,
          },
        };
      })
      .catch((err): LoadResult<GlobalPixelsPayload> => ({
        status: "error",
        message: err instanceof Error ? err.message : String(err),
      }));
    if (globalPixelsCache.size > 40) {
      const oldest = globalPixelsCache.keys().next().value;
      if (oldest) globalPixelsCache.delete(oldest);
    }
    globalPixelsCache.set(cacheKey, p);
  }
  return p;
}

let globalPlacesPromise: Promise<LoadResult<{ latest_month: number; rows: GlobalPlaceRow[] }>> | null = null;

export function fetchGlobalPlaces(): Promise<LoadResult<{ latest_month: number; rows: GlobalPlaceRow[] }>> {
  if (!globalPlacesPromise) {
    globalPlacesPromise = fetch("/api/global/web/places.json")
      .then(async (res): Promise<LoadResult<{ latest_month: number; rows: GlobalPlaceRow[] }>> => {
        if (res.status === 404) return { status: "missing" };
        if (!res.ok) return { status: "error", message: `HTTP ${res.status}` };
        const raw = (await res.json()) as { latest_month?: number; rows?: GlobalPlaceRow[] };
        if (!Array.isArray(raw.rows)) return { status: "missing" };
        const rows = raw.rows.map((r) => ({ ...r, name: cleanName(r.name) }));
        return { status: "ok", data: { latest_month: raw.latest_month ?? 202611, rows } };
      })
      .catch((err): LoadResult<{ latest_month: number; rows: GlobalPlaceRow[] }> => ({
        status: "error",
        message: err instanceof Error ? err.message : String(err),
      }));
  }
  return globalPlacesPromise;
}
