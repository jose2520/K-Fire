"use client";

import { createContext, useContext, useEffect, useReducer, useRef, useState, type Dispatch, type ReactNode } from "react";
import { loadClimatology, loadMeta, loadMonthly, loadRegions } from "./data";
import type { Bbox, CalendarMetric, ClimatologyRow, DisplayMode, LoadResult, Meta, MonthlyRow, Region } from "./types";

export interface Layers {
  basemap: boolean;
  boundaries: boolean;
  cells: boolean;
  outline: boolean;
  wind: boolean;
}

export interface AppState {
  regionId: string | null;
  year: number | null;
  month: number | null;
  mode: DisplayMode;
  view: "globe" | "region";
  tab: "explore" | "rankings" | "lab" | "method" | "data";
  metric: CalendarMetric;
  /** Map focus requested by the FSI ranking (cluster bbox). */
  focus: { bbox: Bbox; nonce: number } | null;
  layers: Layers;
  /** Incremented to request a camera flight even when the region is unchanged. */
  flyNonce: number;
  /** First-run guide card visibility. */
  guide: boolean;
}

/** Filter patch returned by the assistant's set_view tool. */
export interface ViewPatch {
  region_id?: string;
  mode?: DisplayMode;
  year?: number;
  month?: number;
}

export type Action =
  | { type: "selectRegion"; regionId: string; year?: number; month?: number }
  | { type: "selectMonth"; year: number; month: number }
  | { type: "setMode"; mode: DisplayMode }
  | { type: "setMetric"; metric: CalendarMetric }
  | { type: "focusBbox"; bbox: Bbox | null }
  | { type: "backToGlobe" }
  | { type: "setTab"; tab: AppState["tab"] }
  | { type: "toggleLayer"; layer: keyof Layers }
  | { type: "setGuide"; open: boolean }
  | { type: "applyPatch"; patch: ViewPatch }
  | { type: "hydrateUrl"; next: Partial<Pick<AppState, "regionId" | "year" | "month" | "mode" | "metric" | "tab" | "view">> };

const initial: AppState = {
  regionId: null,
  year: null,
  month: null,
  mode: "harmonized",
  view: "globe",
  tab: "explore",
  metric: "activity",
  focus: null,
  layers: { basemap: true, boundaries: true, cells: true, outline: true, wind: false },
  flyNonce: 0,
  guide: true,
};

function reducer(s: AppState, a: Action): AppState {
  switch (a.type) {
    case "selectRegion":
      return {
        ...s,
        regionId: a.regionId,
        year: a.year ?? (a.regionId === s.regionId ? s.year : null),
        month: a.month ?? (a.regionId === s.regionId ? s.month : null),
        view: "region",
        tab: s.tab === "lab" ? "lab" : "explore",
        focus: null,
        flyNonce: s.flyNonce + 1,
      };
    case "selectMonth":
      return { ...s, year: a.year, month: a.month };
    case "setMode":
      return { ...s, mode: a.mode };
    case "setMetric":
      return { ...s, metric: a.metric };
    case "focusBbox":
      return { ...s, focus: a.bbox ? { bbox: a.bbox, nonce: (s.focus?.nonce ?? 0) + 1 } : null };
    case "backToGlobe":
      return { ...s, view: "globe", focus: null, flyNonce: s.flyNonce + 1 };
    case "setTab":
      return { ...s, tab: a.tab };
    case "setGuide":
      return { ...s, guide: a.open };
    case "toggleLayer":
      return { ...s, layers: { ...s.layers, [a.layer]: !s.layers[a.layer] } };
    case "applyPatch": {
      const p = a.patch;
      const regionChanged = p.region_id && p.region_id !== s.regionId;
      return {
        ...s,
        regionId: p.region_id ?? s.regionId,
        mode: p.mode ?? s.mode,
        year: p.year ?? (regionChanged ? null : s.year),
        month: p.month ?? (regionChanged ? null : s.month),
        view: p.region_id ? "region" : s.view,
        tab: s.tab === "lab" ? "lab" : "explore",
        focus: regionChanged ? null : s.focus,
        flyNonce: regionChanged ? s.flyNonce + 1 : s.flyNonce,
      };
    }
    case "hydrateUrl": {
      const n = a.next;
      const hasRegion = Boolean(n.regionId);
      return {
        ...s,
        regionId: n.regionId ?? s.regionId,
        year: n.year ?? s.year,
        month: n.month ?? s.month,
        mode: n.mode ?? s.mode,
        metric: n.metric ?? s.metric,
        tab: n.tab ?? s.tab,
        view: n.view ?? (hasRegion ? "region" : s.view),
        guide: hasRegion ? false : s.guide,
        flyNonce: hasRegion ? s.flyNonce + 1 : s.flyNonce,
      };
    }
  }
}

interface Store {
  state: AppState;
  dispatch: Dispatch<Action>;
  regions: LoadResult<Region[]> | null;
  meta: LoadResult<Meta> | null;
}

const Ctx = createContext<Store | null>(null);

export function StoreProvider({ children }: { children: ReactNode }) {
  const [state, dispatch] = useReducer(reducer, initial);
  const [regions, setRegions] = useState<LoadResult<Region[]> | null>(null);
  const [meta, setMeta] = useState<LoadResult<Meta> | null>(null);
  const hydratedRef = useRef(false);

  useEffect(() => {
    loadRegions().then(setRegions);
    loadMeta().then(setMeta);
  }, []);

  // Read shareable URL query parameters once on mount (?region=CO-VID&mode=raw&metric=anomaly&year=2016&month=2&tab=explore).
  useEffect(() => {
    if (hydratedRef.current || typeof window === "undefined") return;
    hydratedRef.current = true;
    const sp = new URLSearchParams(window.location.search);
    if (!sp.size) return;
    const regionId = sp.get("region") || undefined;
    const rawYear = Number(sp.get("year"));
    const rawMonth = Number(sp.get("month"));
    const year = Number.isInteger(rawYear) && rawYear >= 2000 && rawYear <= 2035 ? rawYear : undefined;
    const month = Number.isInteger(rawMonth) && rawMonth >= 1 && rawMonth <= 12 ? rawMonth : undefined;
    const modeParam = sp.get("mode");
    const mode: DisplayMode | undefined = modeParam === "raw" || modeParam === "harmonized" ? modeParam : undefined;
    const metricParam = sp.get("metric");
    const metric: CalendarMetric | undefined =
      metricParam === "activity" || metricParam === "anomaly" || metricParam === "frp" ? metricParam : undefined;
    const tabParam = sp.get("tab");
    const tab: AppState["tab"] | undefined =
      tabParam === "explore" || tabParam === "rankings" || tabParam === "lab" || tabParam === "method" || tabParam === "data"
        ? tabParam
        : undefined;
    if (regionId || year || month || mode || metric || tab) {
      dispatch({ type: "hydrateUrl", next: { regionId, year, month, mode, metric, tab, view: regionId ? "region" : undefined } });
    }
  }, []);

  // Keep the browser URL synchronized so any open view can be copied & shared.
  useEffect(() => {
    if (!hydratedRef.current || typeof window === "undefined") return;
    const sp = new URLSearchParams();
    if (state.regionId && (state.view === "region" || state.tab === "lab")) sp.set("region", state.regionId);
    if (state.tab !== "explore") sp.set("tab", state.tab);
    if (state.mode !== "harmonized") sp.set("mode", state.mode);
    if (state.metric !== "activity") sp.set("metric", state.metric);
    if (state.regionId && state.year) sp.set("year", String(state.year));
    if (state.regionId && state.month) sp.set("month", String(state.month));
    const qs = sp.toString();
    const nextUrl = `${window.location.pathname}${qs ? `?${qs}` : ""}`;
    if (nextUrl !== `${window.location.pathname}${window.location.search}`) {
      window.history.replaceState(null, "", nextUrl);
    }
  }, [state.regionId, state.view, state.tab, state.mode, state.metric, state.year, state.month]);

  return <Ctx.Provider value={{ state, dispatch, regions, meta }}>{children}</Ctx.Provider>;
}

export function useStore(): Store {
  const v = useContext(Ctx);
  if (!v) throw new Error("useStore must be used inside StoreProvider");
  return v;
}

export function useRegion(): Region | null {
  const { state, regions } = useStore();
  if (!state.regionId || regions?.status !== "ok") return null;
  return regions.data.find((r) => r.id === state.regionId) ?? null;
}

export interface RegionData {
  monthly: LoadResult<MonthlyRow[]> | null;
  clim: LoadResult<ClimatologyRow[]> | null;
}

export function useRegionData(regionId: string | null): RegionData {
  const [data, setData] = useState<{ id: string | null } & RegionData>({ id: null, monthly: null, clim: null });
  useEffect(() => {
    if (!regionId) return;
    let alive = true;
    Promise.all([loadMonthly(regionId), loadClimatology(regionId)]).then(([monthly, clim]) => {
      if (alive) setData({ id: regionId, monthly, clim });
    });
    return () => {
      alive = false;
    };
  }, [regionId]);
  if (!regionId || data.id !== regionId) return { monthly: null, clim: null };
  return { monthly: data.monthly, clim: data.clim };
}

/**
 * Generic loader hook for optional files: returns null while loading (or with no key),
 * then the LoadResult for the current key. `load` is read through a ref so callers can
 * pass an inline closure; only `key` drives reloading.
 */
export function useLoad<T>(key: string | null, load: () => Promise<LoadResult<T>>): LoadResult<T> | null {
  const loadRef = useRef(load);
  useEffect(() => {
    loadRef.current = load;
  });
  const [res, setRes] = useState<{ key: string; value: LoadResult<T> } | null>(null);
  useEffect(() => {
    if (!key) return;
    let alive = true;
    loadRef.current().then((value) => {
      if (alive) setRes({ key, value });
    });
    return () => {
      alive = false;
    };
  }, [key]);
  return key && res?.key === key ? res.value : null;
}
