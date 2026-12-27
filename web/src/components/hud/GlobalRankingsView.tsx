"use client";

import { useEffect, useMemo, useState } from "react";
import { ArrowDown, ArrowUp, ArrowUpRight, Download, Globe2, Search, TrendingDown, TrendingUp } from "lucide-react";
import { downloadText } from "@/lib/csv";
import { countryFlag, fetchGlobalPlaces } from "@/lib/global";
import { useI18n, type Lang } from "@/lib/i18n";
import { fmt } from "@/lib/series";
import { useStore } from "@/lib/store";
import type { GlobalPlaceRow, LoadResult } from "@/lib/types";

type Scope = "country" | "state" | "continent";
type SortKey = "mean_per_year" | "share_pct" | "latest_ratio" | "trend_pct_per_decade" | "record_total";

const CONTINENTS = ["All", "South America", "North America", "Africa", "Asia", "Europe", "Oceania"] as const;

const COPY: Record<
  Lang,
  {
    kicker: string;
    title: string;
    intro: string;
    countries: string;
    states: string;
    continents: string;
    search: string;
    allContinents: string;
    exportCsv: string;
    colPlace: string;
    colAnnual: string;
    colShare: string;
    colLatest: string;
    colTrend: string;
    colPeak: string;
    colRecord: string;
    loading: string;
    unavailable: string;
    sourceFoot: string;
    colombiaBadge: string;
    showing: string;
  }
> = {
  en: {
    kicker: "K-Fire · Global & Regional Screener",
    title: "World Harmonized Fire Rankings",
    intro:
      "Compare 26 years of harmonized MODIS + VIIRS fire activity across every country, major state, and continent. Click any row to fly the 3D globe there and open its full burning calendar (Colombia opens in native K-Fire HD).",
    countries: "Countries",
    states: "States / Regions",
    continents: "Continents",
    search: "Filter by country, state, or code…",
    allContinents: "All continents",
    exportCsv: "Export CSV",
    colPlace: "Place",
    colAnnual: "Mean / yr",
    colShare: "World share",
    colLatest: "Latest vs normal",
    colTrend: "Trend / decade",
    colPeak: "Peak",
    colRecord: "Record yr",
    loading: "Loading global harmonized rankings…",
    unavailable: "Global rankings are unavailable offline. Colombia's native K-Fire HD dataset remains fully active in Explore.",
    sourceFoot: "Global harmonized summary table: Fire Harmony / NASA FIRMS (Apache 2.0, NOAA-20 VIIRS-equivalent hotspots). Selecting Colombia opens K-Fire's native 0.1° HD dataset.",
    colombiaBadge: "K-Fire HD",
    showing: "Showing {n} of {total} places",
  },
  es: {
    kicker: "K-Fire · Comparador Global y Regional",
    title: "Rankings Mundiales de Fuego Armonizado",
    intro:
      "Compara 26 años de actividad de fuego MODIS + VIIRS armonizada entre todos los países, estados y continentes del mundo. Haz clic en cualquier fila para volar el globo 3D allí y abrir su calendario de quemas (Colombia abre en K-Fire HD nativo).",
    countries: "Países",
    states: "Estados / Regiones",
    continents: "Continentes",
    search: "Filtrar por país, estado o código…",
    allContinents: "Todos los continentes",
    exportCsv: "Exportar CSV",
    colPlace: "Lugar",
    colAnnual: "Media / año",
    colShare: "% mundial",
    colLatest: "Último vs normal",
    colTrend: "Tendencia / década",
    colPeak: "Pico",
    colRecord: "Año récord",
    loading: "Cargando rankings globales armonizados…",
    unavailable: "Los rankings globales no están disponibles sin conexión. El dataset nativo K-Fire HD de Colombia sigue activo en Explorar.",
    sourceFoot: "Resumen global armonizado: Fire Harmony / NASA FIRMS (Apache 2.0, focos eq. VIIRS NOAA-20). Al elegir Colombia se abre el dataset nativo HD de 0,1° de K-Fire.",
    colombiaBadge: "K-Fire HD",
    showing: "Mostrando {n} de {total} lugares",
  },
};

function SortIcon({ active, asc }: { active: boolean; asc: boolean }) {
  if (!active) return null;
  return asc ? (
    <ArrowUp className="inline size-3 text-[var(--sci)]" aria-hidden />
  ) : (
    <ArrowDown className="inline size-3 text-[var(--sci)]" aria-hidden />
  );
}

export function GlobalRankingsView() {
  const { lang, monthShort } = useI18n();
  const { dispatch } = useStore();
  const c = COPY[lang];
  const [res, setRes] = useState<LoadResult<{ latest_month: number; rows: GlobalPlaceRow[] }> | null>(null);
  const [scope, setScope] = useState<Scope>("country");
  const [continent, setContinent] = useState<string>("All");
  const [query, setQuery] = useState("");
  const [sortKey, setSortKey] = useState<SortKey>("mean_per_year");
  const [asc, setAsc] = useState(false);

  useEffect(() => {
    fetchGlobalPlaces().then(setRes);
  }, []);

  const scoped = useMemo(() => {
    if (res?.status !== "ok") return [];
    return res.data.rows.filter((r) => r.kind === scope && (r.mean_per_year ?? 0) > 0);
  }, [res, scope]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return scoped
      .filter((r) => (continent === "All" || scope === "continent" ? true : r.continent === continent))
      .filter((r) => !q || r.name.toLowerCase().includes(q) || (r.iso3 ?? "").toLowerCase().includes(q) || r.id.toLowerCase().includes(q))
      .sort((a, b) => {
        const av = a[sortKey] ?? -Infinity;
        const bv = b[sortKey] ?? -Infinity;
        return asc ? av - bv : bv - av;
      });
  }, [scoped, continent, scope, query, sortKey, asc]);

  const toggleSort = (k: SortKey) => {
    if (sortKey === k) setAsc((v) => !v);
    else {
      setSortKey(k);
      setAsc(false);
    }
  };

  const openPlace = (r: GlobalPlaceRow) => {
    // Route Colombia directly to K-Fire's native high-resolution CO dataset!
    if (r.kind === "country" && r.id === "COL") {
      dispatch({ type: "selectRegion", regionId: "CO" });
      return;
    }
    const regionId = r.kind === "continent" ? `CONT-${r.id.replace(/[^A-Za-z0-9_-]/g, "_")}` : r.id;
    dispatch({ type: "selectRegion", regionId });
  };

  const exportCsv = () => {
    const header = "id,kind,name,iso3,continent,mean_per_year,share_pct,latest_ratio,trend_pct_per_decade,peak_month,record_year,record_total";
    const lines = filtered.slice(0, 500).map((r) =>
      [
        r.id,
        r.kind,
        `"${r.name.replaceAll('"', '""')}"`,
        r.iso3 ?? "",
        r.continent ?? "",
        r.mean_per_year ?? "",
        r.share_pct ?? "",
        r.latest_ratio ?? "",
        r.trend_pct_per_decade ?? "",
        r.peak_month ?? "",
        r.record_year ?? "",
        r.record_total ?? "",
      ].join(","),
    );
    downloadText(`kfire_global_rankings_${scope}.csv`, `${header}\n${lines.join("\n")}\n`);
  };

  return (
    <article className="glass-panel panel-solid hud-frame pointer-events-auto mx-auto flex max-h-full w-full max-w-4xl flex-col overflow-y-auto rounded-[20px] px-5 py-5 text-[13.5px] text-[var(--text-2)] sm:px-7 sm:py-6">
      <div className="mb-1 flex items-center gap-1.5">
        <span className="neon-dot" aria-hidden />
        <span className="t-kicker">{c.kicker}</span>
      </div>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="font-display text-[23px] leading-tight font-bold tracking-tight text-[var(--text-1)]">{c.title}</h2>
          <p className="mt-1 max-w-[68ch] text-[13px] leading-relaxed text-[var(--text-2)]">{c.intro}</p>
        </div>
        <button type="button" className="btn btn-quiet !h-8.5 !px-3 text-xs" disabled={filtered.length === 0} onClick={exportCsv}>
          <Download className="size-3.5 text-[var(--sci)]" aria-hidden />
          {c.exportCsv}
        </button>
      </div>

      {/* Controls */}
      <div className="mt-4 flex flex-wrap items-center gap-2 border-y border-[var(--line)] py-3">
        <div role="tablist" className="seg">
          {(["country", "state", "continent"] as const).map((s) => (
            <button key={s} role="tab" aria-selected={scope === s} onClick={() => setScope(s)}>
              {s === "country" ? c.countries : s === "state" ? c.states : c.continents}
            </button>
          ))}
        </div>

        <div className="surface-inset flex min-w-[11rem] flex-1 items-center rounded-xl px-3 py-1.5">
          <Search className="mr-2 size-3.5 shrink-0 text-[var(--sci)]" aria-hidden />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={c.search}
            aria-label={c.search}
            className="w-full border-none bg-transparent p-0 text-xs text-[var(--text-1)] placeholder:text-[var(--text-3)] focus:outline-none"
          />
        </div>

        {scope !== "continent" && (
          <select
            aria-label={c.allContinents}
            value={continent}
            onChange={(e) => setContinent(e.target.value)}
            className="surface-inset h-8.5 rounded-xl px-2.5 text-xs font-medium text-[var(--text-1)] outline-none cursor-pointer"
          >
            {CONTINENTS.map((ct) => (
              <option key={ct} value={ct} className="bg-[var(--option-bg)] text-[var(--text-1)]">
                {ct === "All" ? c.allContinents : ct}
              </option>
            ))}
          </select>
        )}
      </div>

      {/* Table */}
      {!res ? (
        <div className="flex items-center gap-2 py-10 text-xs text-[var(--text-3)]">
          <Globe2 className="size-4 animate-spin text-[var(--sci)]" aria-hidden />
          {c.loading}
        </div>
      ) : res.status !== "ok" ? (
        <p className="mt-4 rounded-xl border border-[var(--line)] bg-[var(--ink-2)] px-4 py-3 text-xs text-[var(--text-2)]">{c.unavailable}</p>
      ) : (
        <>
          <div className="mt-2.5 flex items-center justify-between text-[11.5px] text-[var(--text-3)]">
            <span>{c.showing.replace("{n}", String(Math.min(80, filtered.length))).replace("{total}", String(filtered.length))}</span>
            <span className="font-mono">2001–2026</span>
          </div>
          <div className="mt-2 overflow-x-auto">
            <table className="num w-full text-xs">
              <thead className="border-b border-[var(--line)] text-[var(--text-3)]">
                <tr>
                  <th className="w-7 py-2 text-left font-medium">#</th>
                  <th className="py-2 pr-2 text-left font-medium">{c.colPlace}</th>
                  <th className="cursor-pointer py-2 px-2 text-right font-medium hover:text-[var(--text-1)]" onClick={() => toggleSort("mean_per_year")}>
                    {c.colAnnual} <SortIcon active={sortKey === "mean_per_year"} asc={asc} />
                  </th>
                  <th className="hidden cursor-pointer py-2 px-2 text-right font-medium hover:text-[var(--text-1)] sm:table-cell" onClick={() => toggleSort("share_pct")}>
                    {c.colShare} <SortIcon active={sortKey === "share_pct"} asc={asc} />
                  </th>
                  <th className="cursor-pointer py-2 px-2 text-right font-medium hover:text-[var(--text-1)]" onClick={() => toggleSort("latest_ratio")}>
                    {c.colLatest} <SortIcon active={sortKey === "latest_ratio"} asc={asc} />
                  </th>
                  <th className="cursor-pointer py-2 px-2 text-right font-medium hover:text-[var(--text-1)]" onClick={() => toggleSort("trend_pct_per_decade")}>
                    {c.colTrend} <SortIcon active={sortKey === "trend_pct_per_decade"} asc={asc} />
                  </th>
                  <th className="hidden py-2 px-2 text-right font-medium md:table-cell">{c.colPeak}</th>
                  <th className="hidden cursor-pointer py-2 pl-2 text-right font-medium hover:text-[var(--text-1)] sm:table-cell" onClick={() => toggleSort("record_total")}>
                    {c.colRecord} <SortIcon active={sortKey === "record_total"} asc={asc} />
                  </th>
                </tr>
              </thead>
              <tbody>
                {filtered.slice(0, 80).map((r, i) => {
                  const isCol = r.kind === "country" && r.id === "COL";
                  const trend = r.trend_pct_per_decade;
                  return (
                    <tr
                      key={`${r.kind}:${r.id}`}
                      onClick={() => openPlace(r)}
                      className={`cursor-pointer border-t border-[var(--line)] transition-colors hover:bg-[var(--surface-hover)] ${
                        isCol ? "bg-[var(--sci-soft)]/60" : ""
                      }`}
                    >
                      <td className="py-2 text-[var(--text-3)]">{i + 1}</td>
                      <td className="max-w-[13rem] py-2 pr-2">
                        <div className="flex items-center gap-1.5">
                          <span className="shrink-0">{countryFlag(r.iso3 ?? (r.kind === "continent" ? "CONTINENT" : "WORLD"))}</span>
                          <span className="truncate font-semibold text-[var(--text-1)]">{r.name}</span>
                          {isCol && (
                            <span className="shrink-0 rounded bg-[var(--sci-soft)] px-1.5 py-0.5 font-mono text-[9.5px] font-bold text-[var(--sci)]">
                              {c.colombiaBadge}
                            </span>
                          )}
                          <ArrowUpRight className="ml-auto size-3 shrink-0 text-[var(--text-3)]" aria-hidden />
                        </div>
                      </td>
                      <td className="py-2 px-2 text-right font-semibold text-[var(--text-1)]">{fmt(r.mean_per_year, 0)}</td>
                      <td className="hidden py-2 px-2 text-right text-[var(--text-2)] sm:table-cell">
                        {r.share_pct != null ? `${fmt(r.share_pct, r.share_pct >= 1 ? 1 : 2)}%` : "—"}
                      </td>
                      <td className="py-2 px-2 text-right">
                        {r.latest_ratio != null ? (
                          <span
                            className={`font-semibold ${
                              r.latest_ratio >= 1.4
                                ? "text-[#ff6b2b]"
                                : r.latest_ratio <= 0.7
                                  ? "text-[var(--sci)]"
                                  : "text-[var(--text-2)]"
                            }`}
                          >
                            ×{fmt(r.latest_ratio, 2)}
                          </span>
                        ) : (
                          "—"
                        )}
                      </td>
                      <td className="py-2 px-2 text-right">
                        {trend != null ? (
                          <span
                            className={`inline-flex items-center justify-end gap-0.5 font-semibold ${
                              trend > 8 ? "text-[#ff6b2b]" : trend < -8 ? "text-[var(--sci)]" : "text-[var(--text-2)]"
                            }`}
                          >
                            {trend > 8 ? (
                              <TrendingUp className="size-3" aria-hidden />
                            ) : trend < -8 ? (
                              <TrendingDown className="size-3" aria-hidden />
                            ) : null}
                            {trend >= 0 ? "+" : "−"}
                            {fmt(Math.abs(trend), 0)}%
                          </span>
                        ) : (
                          "—"
                        )}
                      </td>
                      <td className="hidden py-2 px-2 text-right text-[var(--text-2)] md:table-cell">
                        {r.peak_month ? monthShort(r.peak_month) : "—"}
                      </td>
                      <td className="hidden py-2 pl-2 text-right text-[var(--text-2)] sm:table-cell">
                        {r.record_year ? String(Math.round(r.record_year)) : "—"}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <p className="mt-4 border-t border-[var(--line)] pt-3 text-[11.5px] text-[var(--text-3)]">{c.sourceFoot}</p>
        </>
      )}
    </article>
  );
}
