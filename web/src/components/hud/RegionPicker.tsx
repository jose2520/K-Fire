"use client";

import { useMemo, useState } from "react";
import { ArrowRight, ChevronDown, Crosshair, Globe2, MapPin, Search, X } from "lucide-react";
import { DataState } from "./DataState";
import { countryFlag, countryLabel } from "@/lib/global";
import { useI18n } from "@/lib/i18n";
import { useStore } from "@/lib/store";
import type { Region } from "@/lib/types";

interface Demo {
  label: string;
  find: (regions: Region[]) => Region | undefined;
  year?: number;
  month?: number;
}

const byIdOrName = (id: RegExp, name: RegExp) => (rs: Region[]) =>
  rs.find((r) => id.test(r.id)) ?? rs.find((r) => name.test(r.name));

export const DEMOS: Demo[] = [
  {
    label: "La Rioja (AR) — Jul 2026",
    find: (rs) => byIdOrName(/CHILECITO/i, /chilecito/i)(rs) ?? rs.find((r) => r.country === "ARG" && /la rioja/i.test(r.name)) ?? rs.find((r) => r.id === "ARG"),
    year: 2026,
    month: 7,
  },
  { label: "Vichada (CO-VID)", find: byIdOrName(/^CO-VID$/, /^vichada$/i) },
  { label: "Sierra Nevada de Santa Marta", find: byIdOrName(/^DEMO-SNSM$/, /sierra nevada/i) },
];

const isNational = (r: Region) => r.id === r.country || r.kind === "country" || r.kind === "world";

/** Case- and accent-insensitive key for the place search. */
const fold = (s: string) => s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");

/** Most specific (smallest bbox) region containing the point (prioritizing native K-Fire regions). */
export function regionAt(regions: Region[], lat: number, lon: number): Region | undefined {
  return regions
    .filter((r) => r.kind !== "world" && r.kind !== "continent" && lon >= r.bbox[0] && lon <= r.bbox[2] && lat >= r.bbox[1] && lat <= r.bbox[3])
    .sort((a, b) => {
      const originDiff = Number(a.origin === "global") - Number(b.origin === "global");
      if (originDiff !== 0) return originDiff;
      return (a.bbox[2] - a.bbox[0]) * (a.bbox[3] - a.bbox[1]) - (b.bbox[2] - b.bbox[0]) * (b.bbox[3] - b.bbox[1]);
    })[0];
}

export function RegionPicker({ collapsible = false }: { collapsible?: boolean }) {
  const { state, dispatch, regions } = useStore();
  const { t, lang } = useI18n();
  const list = useMemo(() => (regions?.status === "ok" ? regions.data : []), [regions]);

  // Build ordered country list: Colombia ("CO", K-Fire HD) pinned first, then World & Continents, then all countries A-Z.
  const countryOptions = useMemo(() => {
    const byCode = new Map<string, string>();
    for (const r of list) {
      if (!byCode.has(r.country)) {
        byCode.set(r.country, r.country_name ?? (r.id === r.country ? r.name : r.country));
      }
    }
    const entries = [...byCode.entries()].map(([code, fallback]) => ({
      code,
      label: countryLabel(code, lang, fallback),
      flag: countryFlag(code),
    }));
    const rank = (code: string) => (code === "CO" ? 0 : code === "WORLD" ? 1 : code === "CONTINENT" ? 2 : 3);
    return entries.sort((a, b) => rank(a.code) - rank(b.code) || a.label.localeCompare(b.label, lang));
  }, [list, lang]);

  const current = list.find((r) => r.id === state.regionId);
  const [country, setCountry] = useState<string>("");
  const activeCountry = country || current?.country || (countryOptions.some((c) => c.code === "CO") ? "CO" : countryOptions[0]?.code) || "";

  const admins = useMemo(
    () => list.filter((r) => r.country === activeCountry && !isNational(r)).sort((a, b) => a.name.localeCompare(b.name, lang)),
    [list, activeCountry, lang],
  );
  const national = useMemo(() => list.find((r) => r.country === activeCountry && isNational(r)), [list, activeCountry]);

  const [lat, setLat] = useState("");
  const [lon, setLon] = useState("");
  const [msg, setMsg] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [manual, setManual] = useState<{ view: string; open: boolean } | null>(null);
  const expanded = !collapsible || (manual && manual.view === state.view ? manual.open : state.view === "globe");

  const q = fold(query.trim());
  const matches = useMemo(() => {
    if (!q) return [];
    const scored: { r: Region; score: number }[] = [];
    for (const r of list) {
      const nameFold = fold(r.name);
      const idFold = fold(r.id);
      const cLabel = fold(countryLabel(r.country, lang, r.country_name));
      let score = 0;
      if (nameFold === q || idFold === q) score = 100;
      else if (nameFold.startsWith(q)) score = 80;
      else if (cLabel === q && isNational(r)) score = 95;
      else if (cLabel.startsWith(q) && isNational(r)) score = 75;
      else if (nameFold.includes(q)) score = 50;
      else if (cLabel.includes(q)) score = isNational(r) ? 65 : 25;
      else if (idFold.includes(q)) score = 40;
      else continue;
      if (r.origin !== "global") score += 12;
      if (isNational(r)) score += 6;
      scored.push({ r, score });
    }
    return scored
      .sort((a, b) => b.score - a.score || a.r.name.localeCompare(b.r.name, lang))
      .slice(0, 9)
      .map((x) => x.r);
  }, [list, q, lang]);

  const globalCount = useMemo(() => countryOptions.filter((c) => c.code !== "WORLD" && c.code !== "CONTINENT").length, [countryOptions]);

  const select = (id: string, year?: number, month?: number) => dispatch({ type: "selectRegion", regionId: id, year, month });

  const findByCoords = (e: React.FormEvent) => {
    e.preventDefault();
    const la = Number(lat);
    const lo = Number(lon);
    if (lat.trim() === "" || lon.trim() === "" || !Number.isFinite(la) || !Number.isFinite(lo) || Math.abs(la) > 90 || Math.abs(lo) > 180) {
      setMsg(t("invalidCoords"));
      return;
    }
    const r = regionAt(list, la, lo);
    if (!r) setMsg(t("noRegionAtPoint"));
    else {
      setMsg(null);
      select(r.id);
    }
  };

  return (
    <nav
      aria-label={t("region")}
      className="glass-panel hud-frame pointer-events-auto flex flex-col space-y-3 rounded-[18px] p-3.5 text-xs text-[var(--text-1)]"
    >
      {/* Search Bar with Collapse Icon */}
      <div className="surface-inset relative flex items-center rounded-xl px-3 py-2 text-[var(--text-2)]">
        <Search className="mr-2 size-3.5 shrink-0 text-[var(--sci)]" aria-hidden />
        <input
          type="search"
          className="w-full border-none bg-transparent p-0 text-xs text-[var(--text-1)] placeholder:text-[var(--text-3)] focus:outline-none focus:ring-0 [&::-webkit-search-cancel-button]:hidden"
          placeholder={t("searchPlace")}
          aria-label={t("searchPlace")}
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && matches[0]) {
              e.preventDefault();
              select(matches[0].id);
              setQuery("");
            }
          }}
        />
        {query && (
          <button
            className="mr-1 shrink-0 text-[var(--text-3)] transition hover:text-[var(--text-1)] cursor-pointer"
            aria-label={t("clear")}
            onClick={() => setQuery("")}
          >
            <X className="size-3.5" />
          </button>
        )}
        {collapsible && (
          <button
            className="ml-1 shrink-0 text-[var(--text-3)] transition hover:text-[var(--text-1)] cursor-pointer"
            aria-expanded={expanded}
            aria-label={t("region")}
            onClick={() => setManual({ view: state.view, open: !expanded })}
          >
            <ChevronDown className={`size-4 transition-transform duration-200 ${expanded ? "rotate-180 text-[var(--sci)]" : ""}`} aria-hidden />
          </button>
        )}
      </div>

      {q && (
        <ul
          className="-mt-1.5 flex max-h-64 flex-col gap-1 overflow-y-auto rounded-xl border border-[var(--line-strong)] bg-[var(--ink-1)] p-1.5 shadow-xl backdrop-blur-xl"
          aria-label={t("searchResults")}
        >
          {matches.length === 0 ? (
            <li className="px-2 py-1.5 text-center text-xs text-[var(--text-3)] italic">{t("noMatches")}</li>
          ) : (
            matches.map((r) => (
              <li key={r.id}>
                <button
                  className="flex h-8 w-full items-center justify-between gap-2 rounded-lg px-2 text-left text-xs text-[var(--text-1)] transition hover:bg-[var(--surface-hover)] cursor-pointer"
                  onClick={() => {
                    select(r.id);
                    setQuery("");
                  }}
                >
                  <span className="flex min-w-0 items-center gap-1.5 truncate font-medium">
                    <span className="shrink-0">{countryFlag(r.country)}</span>
                    <span className="truncate">{r.name}</span>
                  </span>
                  <span className="shrink-0 text-[10.5px] text-[var(--text-3)]">
                    {r.origin !== "global" ? (
                      <span className="rounded bg-[var(--sci-soft)] px-1.5 py-0.5 font-mono text-[10px] font-semibold text-[var(--sci)]">
                        CO · HD
                      </span>
                    ) : isNational(r) ? (
                      t("country")
                    ) : (
                      countryLabel(r.country, lang, r.country_name)
                    )}
                  </span>
                </button>
              </li>
            ))
          )}
        </ul>
      )}

      {expanded && (
        <>
          {/* Demo Cases */}
          <div className="space-y-1.5">
            <h3 className="t-kicker flex items-center gap-1.5 px-1">
              <span className="neon-dot" aria-hidden />
              {t("demoCases")}
            </h3>
            <div className="space-y-1">
              {DEMOS.map((d) => {
                const r = d.find(list);
                const active = !!r && state.regionId === r.id;
                return (
                  <button
                    key={d.label}
                    className={`group flex w-full items-center gap-2 rounded-xl border px-2.5 py-1.5 text-left text-xs transition-all duration-180 disabled:cursor-not-allowed disabled:opacity-40 cursor-pointer ${active
                      ? "border-[var(--line-strong)] bg-[var(--sci-soft)] font-semibold text-[var(--text-1)] shadow-[0_0_16px_var(--sci-soft)]"
                      : "border-transparent text-[var(--text-2)] hover:border-[var(--line)] hover:bg-[var(--surface-hover)] hover:text-[var(--text-1)]"
                      }`}
                    disabled={!r}
                    title={r ? r.id : t("notGenerated")}
                    aria-pressed={active}
                    onClick={() => r && select(r.id, d.year, d.month)}
                  >
                    <span
                      className={`h-3 w-1 shrink-0 rounded-full transition-all ${active ? "bg-[var(--sci)] shadow-[0_0_8px_var(--sci)]" : "bg-transparent group-hover:bg-[var(--line-strong)]"
                        }`}
                    />
                    <span
                      className={`size-1.5 shrink-0 rounded-full transition-all ${active ? "bg-[var(--sci)] shadow-[0_0_8px_var(--sci)]" : "border border-[var(--text-3)]"
                        }`}
                      aria-hidden
                    />
                    <span className="truncate">{d.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Region Filters (Colombia Default + All Countries Worldwide) */}
          <div className="space-y-2 border-t border-[var(--line)] pt-2.5">
            <div className="flex items-center justify-between gap-1.5">
              <span className="flex items-center gap-1.5">
                <MapPin className="size-3.5 text-[var(--sci)]" aria-hidden />
                <span className="t-kicker">{t("region")}</span>
              </span>
              {globalCount > 1 && (
                <span className="inline-flex items-center gap-1 rounded-full border border-[var(--line)] bg-[var(--sci-soft)] px-2 py-0.5 font-mono text-[9.5px] font-semibold text-[var(--sci)]">
                  <Globe2 className="size-2.5" aria-hidden />
                  {globalCount}
                </span>
              )}
            </div>

            {regions?.status !== "ok" ? (
              <DataState result={regions} file="/data/regions.json" />
            ) : (
              <>
                <div className="space-y-1">
                  <label className="block px-0.5 text-[11px] font-medium text-[var(--text-3)]">{t("country")}</label>
                  <div className="surface-inset relative flex items-center rounded-xl px-3 py-1.5">
                    <select
                      className="w-full cursor-pointer appearance-none bg-transparent pr-6 text-xs font-medium text-[var(--text-1)] outline-none"
                      value={activeCountry}
                      onChange={(e) => {
                        const next = e.target.value;
                        setCountry(next);
                        const nat = list.find((r) => r.country === next && isNational(r));
                        if (nat) select(nat.id);
                      }}
                    >
                      {countryOptions.map((c) => (
                        <option key={c.code} value={c.code} className="bg-[var(--option-bg)] text-[var(--text-1)]">
                          {c.flag} {c.label}
                          {c.code === "CO" ? " ★ HD" : ""}
                        </option>
                      ))}
                    </select>
                    <ChevronDown className="pointer-events-none absolute right-3 size-3.5 text-[var(--sci)]" aria-hidden />
                  </div>
                </div>

                <div className="space-y-1">
                  <label className="block px-0.5 text-[11px] font-medium text-[var(--text-3)]">{t("adminRegion")}</label>
                  <div className="surface-inset relative flex items-center rounded-xl px-3 py-1.5">
                    <select
                      className="w-full cursor-pointer appearance-none bg-transparent pr-6 text-xs font-medium text-[var(--text-1)] outline-none"
                      value={current && current.country === activeCountry ? current.id : ""}
                      onChange={(e) => e.target.value && select(e.target.value)}
                    >
                      <option value="" className="bg-[var(--option-bg)] text-[var(--text-3)]">
                        —
                      </option>
                      {national && (
                        <option value={national.id} className="bg-[var(--option-bg)] text-[var(--text-1)]">
                          {national.kind === "world" ? national.name : `${t("wholeCountry")} (${national.name})`}
                        </option>
                      )}
                      {admins.map((r) => (
                        <option key={r.id} value={r.id} className="bg-[var(--option-bg)] text-[var(--text-1)]">
                          {r.name}
                        </option>
                      ))}
                    </select>
                    <ChevronDown className="pointer-events-none absolute right-3 size-3.5 text-[var(--sci)]" aria-hidden />
                  </div>
                </div>
              </>
            )}
          </div>

          {/* Coordinates Search */}
          <div className="space-y-1.5 border-t border-[var(--line)] pt-2.5">
            <div className="flex items-center gap-1.5">
              <Crosshair className="size-3.5 text-[var(--sci)]" aria-hidden />
              <span className="t-kicker">{t("latLon")}</span>
            </div>
            <form onSubmit={findByCoords} className="flex flex-col gap-1.5">
              <div className="flex items-center gap-2">
                <div className="surface-inset flex-1 rounded-xl px-2.5 py-1.5">
                  <input
                    className="w-full border-none bg-transparent p-0 font-mono text-xs text-[var(--text-1)] placeholder:text-[var(--text-3)] focus:outline-none focus:ring-0"
                    inputMode="decimal"
                    placeholder={t("lat")}
                    aria-label={t("lat")}
                    value={lat}
                    onChange={(e) => setLat(e.target.value)}
                  />
                </div>
                <div className="surface-inset flex-1 rounded-xl px-2.5 py-1.5">
                  <input
                    className="w-full border-none bg-transparent p-0 font-mono text-xs text-[var(--text-1)] placeholder:text-[var(--text-3)] focus:outline-none focus:ring-0"
                    inputMode="decimal"
                    placeholder={t("lon")}
                    aria-label={t("lon")}
                    value={lon}
                    onChange={(e) => setLon(e.target.value)}
                  />
                </div>
                <button
                  type="submit"
                  className="flex size-8 shrink-0 items-center justify-center rounded-full bg-[linear-gradient(135deg,#0099ff_0%,#0b57f5_100%)] text-white shadow-[0_0_14px_var(--sci-glow)] transition-all duration-180 hover:brightness-110 hover:shadow-[0_0_20px_var(--sci-glow)] active:scale-95 cursor-pointer"
                  title={t("go")}
                  aria-label={t("go")}
                >
                  <ArrowRight className="size-4" aria-hidden />
                </button>
              </div>
              {msg && (
                <p
                  className="rounded-lg border border-[var(--err-border)] bg-[var(--err-bg)] px-2.5 py-1 text-xs text-[var(--err-text)]"
                  role="status"
                >
                  {msg}
                </p>
              )}
            </form>
          </div>
        </>
      )}
    </nav>
  );
}
