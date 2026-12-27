"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { InfoTip } from "@/components/ui/InfoTip";
import { ArrowLeft, Download, X } from "lucide-react";
import { BurnCalendar, PHASE_LABEL, Z_CLASS_LABEL } from "./BurnCalendar";
import { TimeSeries } from "./TimeSeries";
import { EventMode } from "./EventMode";
import { RankingPanel } from "./RankingPanel";
import { DataState } from "@/components/hud/DataState";
import { FireBrief } from "@/components/hud/FireBrief";
import { Switch } from "@/components/hud/Counters";
import { useRegionAnalytics } from "@/lib/analytics";
import { downloadText, monthlyToCsv } from "@/lib/csv";
import { loadOni } from "@/lib/data";
import { countryFlag, fetchGlobalPlaces } from "@/lib/global";
import { useI18n } from "@/lib/i18n";
import { FIRE_GRADIENT, getThemePalette } from "@/lib/palette";
import { displayValue, fmt, fmtSigned, hasMetric, key } from "@/lib/series";
import { useLoad, useRegion, useStore } from "@/lib/store";
import { useTheme } from "@/lib/theme";
import type { CalendarMetric, DisplayMode, EnsoPhase, OniRow, Region, ZClass } from "@/lib/types";

export function ModeToggle({
  mode,
  onChange,
  disabled,
  disabledHint,
}: {
  mode: DisplayMode;
  onChange: (m: DisplayMode) => void;
  disabled?: boolean;
  disabledHint?: string;
}) {
  const { t } = useI18n();
  return (
    <div
      role="radiogroup"
      aria-label={`${t("raw")} / ${t("harmonized")}`}
      aria-disabled={disabled || undefined}
      title={disabled ? disabledHint : undefined}
      className={`seg seg-hero transition-opacity duration-150 ${disabled ? "opacity-40" : ""}`}
    >
      {(["raw", "harmonized"] as const).map((m) => (
        <button key={m} role="radio" aria-checked={mode === m} disabled={disabled} className="disabled:cursor-not-allowed" onClick={() => onChange(m)}>
          {m === "raw" ? t("raw") : t("harmonized")}
        </button>
      ))}
    </div>
  );
}

const METRICS: { k: CalendarMetric; label: "metricActivity" | "metricAnomaly" | "metricFrp" }[] = [
  { k: "activity", label: "metricActivity" },
  { k: "anomaly", label: "metricAnomaly" },
  { k: "frp", label: "metricFrp" },
];

function MetricSelect({
  metric,
  available,
  onChange,
}: {
  metric: CalendarMetric;
  available: (m: CalendarMetric) => boolean;
  onChange: (m: CalendarMetric) => void;
}) {
  const { t } = useI18n();
  return (
    <div role="radiogroup" aria-label={t("metricLabel")} className="seg">
      {METRICS.map(({ k, label }) => {
        const ok = available(k);
        return (
          <button
            key={k}
            role="radio"
            aria-checked={metric === k}
            disabled={!ok}
            title={ok ? undefined : t("metricUnavailable")}
            className="disabled:cursor-not-allowed disabled:opacity-40"
            onClick={() => onChange(k)}
          >
            {t(label)}
          </button>
        );
      })}
    </div>
  );
}

export function CalendarPanel() {
  const { state, dispatch } = useStore();
  const region = useRegion();
  const a = useRegionAnalytics();
  const { t, monthLong } = useI18n();
  const [popover, setPopover] = useState<{ left: number; top: number; flipX: boolean } | null>(null);
  const [tab, setTab] = useState<"series" | "event" | "ranking">("series");
  const [ensoOn, setEnsoOn] = useState(false);
  const calRef = useRef<HTMLDivElement>(null);
  const oniRes = useLoad("oni", loadOni);
  const oni = useMemo(() => {
    if (oniRes?.status !== "ok") return null;
    const m = new Map<string, OniRow>();
    for (const o of oniRes.data) m.set(key(o.year, o.month), o);
    return m;
  }, [oniRes]);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setPopover(null);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  if (!state.regionId) return null;
  const regionFile = `/data/monthly/${state.regionId}.json`;

  const sel = a.selected;
  const row = a.selectedRow;
  const an = a.anomaly;
  const metric: CalendarMetric = hasMetric(a.rows, state.metric) ? state.metric : "activity";
  const isZ = metric === "anomaly";
  const selOni = sel ? oni?.get(key(sel.year, sel.month)) : undefined;

  const explain =
    metric === "anomaly"
      ? t("anomalyExplain")
      : metric === "frp"
        ? state.mode === "raw"
          ? t("frpExplainRaw")
          : t("frpExplainHarm")
        : state.mode === "raw"
          ? t("rawExplain")
          : t("harmonizedExplain");
  const unit =
    metric === "anomaly" ? t("unitZ") : metric === "frp" ? t("unitFrp") : state.mode === "raw" ? t("unitRaw") : t("unitHarm");

  return (
    <section aria-label={t("calendarTitle")} className="glass-panel hud-frame rise flex flex-col rounded-[20px]">
      <header className="flex flex-col gap-3 border-b border-[var(--line)] px-4.5 pt-4 pb-3.5">
        <div className="flex flex-wrap items-start justify-between gap-2.5">
          <div className="min-w-0">
            <div className="mb-0.5 flex items-center gap-1.5">
              <span className="neon-dot" aria-hidden />
              <span className="t-kicker">{t("calendarTitle")}</span>
              <span className="rounded border border-[var(--line)] bg-[var(--ink-2)] px-1.5 py-0.5 font-mono text-[9.5px] font-bold text-[var(--text-2)]">
                {state.regionId}
              </span>
            </div>
            <h2 className="font-display flex items-center gap-2 text-[21px] leading-tight font-bold tracking-tight text-[var(--text-1)]">
              {region && <span className="text-lg">{countryFlag(region.country)}</span>}
              <span className="truncate">{region?.name ?? state.regionId}</span>
            </h2>
          </div>

          <div className="flex shrink-0 items-center gap-1.5">
            <button
              className="btn !h-8 !px-3 text-xs"
              disabled={!a.rows}
              onClick={() => a.rows && downloadText(`${state.regionId}_monthly.csv`, monthlyToCsv(state.regionId!, a.rows))}
            >
              <Download className="size-3.5 text-[var(--sci)]" aria-hidden /> {t("downloadCsv")}
            </button>
            <button className="btn btn-quiet !h-8 !px-2.5 text-xs" onClick={() => dispatch({ type: "backToGlobe" })}>
              <ArrowLeft className="size-3.5 text-[var(--sci)]" aria-hidden /> {t("backToGlobe")}
            </button>
          </div>
        </div>

        {/* Unified Flight-Deck Control Bar */}
        <div className="telemetry-screen flex flex-col gap-2 px-3 py-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="flex items-center gap-1">
              <ModeToggle
                mode={state.mode}
                onChange={(m) => dispatch({ type: "setMode", mode: m })}
                disabled={isZ}
                disabledHint={t("modeNotApplicable")}
              />
              <InfoTip k={state.mode === "raw" ? "infoRaw" : "infoHarmonized"} label={state.mode === "raw" ? t("raw") : t("harmonized")} />
            </span>

            <span className="flex items-center gap-1">
              <MetricSelect
                metric={metric}
                available={(m) => hasMetric(a.rows, m)}
                onChange={(m) => dispatch({ type: "setMetric", metric: m })}
              />
              <InfoTip k={metric === "anomaly" ? "infoHfai" : metric === "frp" ? "infoFrp" : "infoViirsEq"} />
            </span>
          </div>

          <p className="text-[11.5px] leading-snug text-[var(--text-2)]">
            {explain} <span className="t-caption font-mono">· {unit}</span>
            {isZ && <span className="t-caption block text-[var(--sci)]">{t("modeNotApplicable")}</span>}
          </p>
        </div>
      </header>

      {!a.rows ? (
        <DataState result={a.monthly} file={regionFile} />
      ) : (
        <div className="grid gap-y-4 px-4 pt-3.5 pb-4.5">
          <FireBrief />
          <div ref={calRef} className="telemetry-screen relative min-w-0 p-2.5">
            <BurnCalendar
              rows={a.rows}
              years={a.years}
              mode={state.mode}
              metric={metric}
              peakMonth={a.peak}
              selected={sel}
              oni={ensoOn ? oni : null}
              onSelect={(year, month, at) => {
                dispatch({ type: "selectMonth", year, month });
                const p = at ?? { x: 120, y: 80 };
                const h = calRef.current?.clientHeight ?? 9999;
                const w = calRef.current?.clientWidth ?? 9999;
                setPopover({
                  left: p.x + 12,
                  top: p.y + 420 > h ? Math.max(0, p.y - 420) : p.y + 12,
                  flipX: p.x + 300 > w,
                });
              }}
            />
            <Legend metric={metric} />
            <EnsoLegend available={oni != null} on={ensoOn} onToggle={() => setEnsoOn((v) => !v)} />
            {popover && sel && (
              <div
                role="dialog"
                aria-label={t("detail")}
                className="glass-panel panel-solid hud-frame absolute z-20 w-72 rounded-[18px] border border-[var(--line-strong)] p-4 text-[13px] text-[var(--text-1)]"
                style={{
                  left: popover.left,
                  top: popover.top,
                  transform: popover.flipX ? "translateX(calc(-100% - 24px))" : undefined,
                }}
              >
                <div className="mb-2.5 flex items-center justify-between border-b border-[var(--line)] pb-2">
                  <p className="font-display text-[15px] font-bold text-[var(--text-1)]">
                    {monthLong(sel.month)} {sel.year}
                  </p>
                  <button
                    className="btn btn-quiet btn-icon !size-7 text-[var(--text-3)] hover:text-[var(--text-1)]"
                    aria-label={t("close")}
                    onClick={() => setPopover(null)}
                  >
                    <X className="size-3.5" />
                  </button>
                </div>
                {row ? (
                  <dl className="num grid grid-cols-[auto_1fr] gap-x-3 gap-y-1.5 text-xs">
                    <dt className="text-[var(--text-3)]">{t("value")}</dt>
                    <dd className="text-right font-semibold text-[var(--text-1)]">
                      {fmt(displayValue(row, state.mode), 1)}{" "}
                      <span className="text-[var(--sci)]">({state.mode === "raw" ? t("observed") : t("estimated")})</span>
                    </dd>
                    <dt className="text-[var(--text-3)]">{t("median")}</dt>
                    <dd className="text-right text-[var(--text-2)]">{fmt(an?.median, 1)}</dd>
                    <dt className="text-[var(--text-3)]">{t("percentile")}</dt>
                    <dd className="text-right text-[var(--text-2)]">
                      {an?.percentile != null ? `P${fmt(an.percentile, 0)}` : "—"}{" "}
                      <span className="text-[var(--text-3)]">({t("basedOnYears", { n: an?.nYears ?? 0 })})</span>
                    </dd>
                    {row.z != null && (
                      <>
                        <dt className="text-[var(--text-3)]">{t("hfai")}</dt>
                        <dd className="flex items-center justify-end gap-1.5 text-right font-medium text-[var(--text-1)]">
                          {row.z_class && <ClassSwatch c={row.z_class} />}
                          {fmtSigned(row.z, 2)}
                          {row.z_class && <span className="text-[var(--sci)]">({t(Z_CLASS_LABEL[row.z_class])})</span>}
                        </dd>
                      </>
                    )}
                    {row.frp_harmonized != null && (
                      <>
                        <dt className="text-[var(--text-3)]">{t("frpHarm")}</dt>
                        <dd className="text-right text-[var(--text-2)]">{fmt(row.frp_harmonized, 0)} MW</dd>
                      </>
                    )}
                    {selOni && (
                      <>
                        <dt className="text-[var(--text-3)]">{t("oni")}</dt>
                        <dd className="text-right text-[var(--text-2)]">
                          {fmtSigned(selOni.oni, 1)} <span className="text-[var(--sci)]">({t(PHASE_LABEL[selOni.phase])})</span>
                        </dd>
                      </>
                    )}
                    <dt className="text-[var(--text-3)]">{t("sourceSat")}</dt>
                    <dd className="text-right text-[var(--text-2)]">{row.source ?? "—"}</dd>
                    <dt className="text-[var(--text-3)]">{t("factor")}</dt>
                    <dd className="text-right text-[var(--text-2)]">{fmt(row.factor, 2)}</dd>
                    <dt className="text-[var(--text-3)]">{t("regimeLabel")}</dt>
                    <dd className="text-right text-[var(--text-2)]">{row.regime ?? "—"}</dd>
                    <dt className="t-kicker col-span-2 mt-2 border-t border-[var(--line)] pt-2">{t("rawVsHarm")}</dt>
                    <dt className="text-[var(--text-3)]">{t("modisRaw")}</dt>
                    <dd className="text-right text-[var(--text-2)]">{fmt(row.raw_modis, 0)}</dd>
                    <dt className="text-[var(--text-3)]">{t("viirsRaw")}</dt>
                    <dd className="text-right text-[var(--text-2)]">{fmt(row.raw_viirs, 0)}</dd>
                    <dt className="text-[var(--text-3)]">{t("harmonized")}</dt>
                    <dd className="text-right font-semibold text-[var(--sci)]">{fmt(row.harmonized, 1)}</dd>
                    {row.harmonized_p5 != null && row.harmonized_p95 != null && (
                      <>
                        <dt className="text-[var(--text-3)]">{t("uncertainty")}</dt>
                        <dd className="text-right text-[var(--text-3)]">
                          {fmt(row.harmonized_p5, 1)}–{fmt(row.harmonized_p95, 1)}
                        </dd>
                      </>
                    )}
                    {an?.diff != null && (
                      <>
                        <dt className="text-[var(--text-3)]">Δ</dt>
                        <dd className="text-right font-semibold text-[var(--text-1)]">{fmtSigned(an.diff, 1)}</dd>
                      </>
                    )}
                  </dl>
                ) : (
                  <p className="text-[var(--text-2)]">{t("noSensor")}</p>
                )}
              </div>
            )}
          </div>

          <div className="flex min-w-0 flex-col gap-3">
            <div role="tablist" className="flex gap-5 border-b border-[var(--line)]">
              {(["series", "event", "ranking"] as const).map((k) => (
                <button
                  key={k}
                  role="tab"
                  aria-selected={tab === k}
                  className={`font-display -mb-px h-9 border-b-2 text-[13.5px] whitespace-nowrap transition-all duration-180 cursor-pointer ${tab === k
                    ? "border-[var(--sci)] font-bold text-[var(--sci)] drop-shadow-[0_0_8px_var(--sci-soft)]"
                    : "border-transparent font-medium text-[var(--text-3)] hover:text-[var(--text-1)]"
                    }`}
                  onClick={() => setTab(k)}
                >
                  {k === "series" ? t("timeSeries") : k === "event" ? t("eventMode") : t("rankingTab")}
                </button>
              ))}
            </div>
            {tab === "series" ? (
              <TimeSeries rows={a.rows} mode={state.mode} regionId={state.regionId ?? undefined} />
            ) : tab === "ranking" ? (
              region?.origin === "global" ? (
                <GlobalSubregionRanking region={region} />
              ) : sel && region ? (
                <RankingPanel country={region.country} year={sel.year} month={sel.month} />
              ) : null
            ) : sel ? (
              <EventMode
                rows={a.rows}
                years={a.years}
                year={sel.year}
                month={sel.month}
                onChange={(year, month) => dispatch({ type: "selectMonth", year, month })}
              />
            ) : null}
            {a.clim && a.clim.status !== "ok" && (
              <DataState result={a.clim} file={`/data/climatology/${state.regionId}.json`} />
            )}
          </div>
        </div>
      )}
    </section>
  );
}

function GlobalSubregionRanking({ region }: { region: Region }) {
  const { lang } = useI18n();
  const { dispatch } = useStore();
  const res = useLoad("global-places", fetchGlobalPlaces);
  const rows = useMemo(() => {
    if (res?.status !== "ok") return [];
    const all = res.data.rows;
    const scoreOf = (r: (typeof all)[number]) => r.ytd ?? r.mean_per_year ?? 0;
    if (region.kind === "world") {
      return all.filter((r) => r.kind === "country").sort((a, b) => scoreOf(b) - scoreOf(a)).slice(0, 18);
    }
    if (region.kind === "continent") {
      return all
        .filter((r) => r.kind === "country" && r.continent === (region.global_id ?? region.name))
        .sort((a, b) => scoreOf(b) - scoreOf(a))
        .slice(0, 20);
    }
    const iso3 = region.kind === "state" ? region.country : (region.global_id ?? region.id);
    const states = all.filter((r) => r.kind === "state" && r.iso3 === iso3);
    return states.sort((a, b) => scoreOf(b) - scoreOf(a)).slice(0, 20);
  }, [res, region]);

  const maxVal = Math.max(1, ...rows.map((r) => r.ytd ?? r.mean_per_year ?? 0));

  return (
    <div className="flex min-w-0 flex-col gap-2">
      <div>
        <p className="text-[13px] font-medium text-[var(--text-1)]">
          {region.kind === "world" || region.kind === "continent"
            ? lang === "es"
              ? `Países más activos · ${region.name}`
              : `Most active countries · ${region.name}`
            : lang === "es"
              ? `Estados / provincias más activos · ${region.country_name ?? region.name}`
              : `Most active states / provinces · ${region.country_name ?? region.name}`}
        </p>
        <p className="t-caption mt-0.5">
          {lang === "es"
            ? "Actividad acumulada armonizada eq. VIIRS (Fire Harmony). Haz clic en cualquier fila para abrirla en el mapa."
            : "Year-to-date harmonized VIIRS-eq. activity (Fire Harmony). Click any row to jump directly to it on the map."}
        </p>
      </div>
      {res == null ? (
        <p className="t-caption py-2">{lang === "es" ? "Cargando…" : "Loading…"}</p>
      ) : rows.length === 0 ? (
        <p className="t-caption py-2">
          {lang === "es" ? "Sin subregiones administrativas con actividad registrada." : "No administrative subregions with recorded activity."}
        </p>
      ) : (
        <table className="num w-full text-xs">
          <thead className="text-[var(--text-3)]">
            <tr>
              <th className="w-6 py-1 text-left font-normal">#</th>
              <th className="text-left font-normal">{lang === "es" ? "Subregión" : "Subregion"}</th>
              <th className="w-[30%] text-left font-normal">{lang === "es" ? "Acumulado año" : "Year to date"}</th>
              <th className="text-right font-normal">{lang === "es" ? "Vs normal" : "Vs normal"}</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r, i) => {
              const label = r.kind === "state" && r.name.includes(", ") ? r.name.slice(0, r.name.lastIndexOf(", ")) : r.name;
              const active = r.id === region.id;
              const val = r.ytd ?? r.mean_per_year ?? 0;
              const pct = r.ytd_ratio != null ? (r.ytd_ratio - 1) * 100 : null;
              return (
                <tr
                  key={r.id}
                  onClick={() => dispatch({ type: "selectRegion", regionId: r.id })}
                  className={`cursor-pointer border-t border-[var(--line)] transition-colors duration-150 hover:bg-[var(--surface-hover)] ${active ? "bg-[var(--sci-soft)]" : ""}`}
                >
                  <td className="py-1.5 text-[var(--text-3)]">{i + 1}</td>
                  <td className="max-w-[10rem] truncate pr-2 font-medium text-[var(--text-1)]">{label}</td>
                  <td className="pr-2">
                    <span className="flex items-center gap-2">
                      <span className="relative h-1.5 flex-1 overflow-hidden rounded-full bg-[var(--ink-3)]" aria-hidden>
                        <span
                          className="absolute inset-y-0 left-0 rounded-full bg-[var(--sci)]"
                          style={{ width: `${Math.max(3, Math.min(100, (val / maxVal) * 100))}%` }}
                        />
                      </span>
                      <span className="w-12 text-right text-[var(--text-1)]">{fmt(val, 0)}</span>
                    </span>
                  </td>
                  <td className={`text-right font-mono ${pct != null && pct > 20 ? "text-[#ff6b4a]" : pct != null && pct < -20 ? "text-[var(--sci)]" : "text-[var(--text-2)]"}`}>
                    {pct != null ? `${pct >= 0 ? "+" : ""}${fmt(pct, 0)}%` : "—"}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      )}
    </div>
  );
}

function ClassSwatch({ c }: { c: ZClass }) {
  const { theme } = useTheme();
  const pal = getThemePalette(theme);
  return <span className="inline-block h-2.5 w-3.5 shrink-0 rounded-[2px] border border-[var(--line)]" style={{ background: pal.anomaly[c] }} aria-hidden />;
}

const Z_LEGEND: { c: ZClass; range: (to: string) => string }[] = [
  { c: "below", range: () => "z < −0.5" },
  { c: "normal", range: (to) => `−0.5 ${to} 1` },
  { c: "moderate", range: (to) => `1 ${to} 2` },
  { c: "critical", range: () => "z > 2" },
];

function Legend({ metric }: { metric: CalendarMetric }) {
  const { t } = useI18n();
  const to = t("rangeTo");
  return (
    <div className="t-caption mt-2.5 flex flex-wrap items-center gap-x-5 gap-y-1.5 px-1">
      {metric === "anomaly" ? (
        <span className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <span>{t("anomalyClasses")}:</span>
          {Z_LEGEND.map(({ c, range }) => (
            <span key={c} className="flex items-center gap-1.5">
              <ClassSwatch c={c} />
              <span className="text-[var(--text-2)]">{t(Z_CLASS_LABEL[c])}</span>
              <span className="num">({range(to)})</span>
            </span>
          ))}
        </span>
      ) : (
        <span className="flex items-center gap-2">
          <span>{t("low")}</span>
          <span className="h-1.5 w-24 rounded-full" style={{ background: FIRE_GRADIENT }} aria-hidden />
          <span>
            {t("high")}
            {metric === "frp" ? " · MW" : ""}
          </span>
        </span>
      )}
      <span className="flex items-center gap-1.5">
        <span className="hatch h-2.5 w-3.5 rounded-[2px]" aria-hidden />
        {t("noSensor")}
      </span>
      <span className="flex items-center gap-1.5">
        <span className="h-2.5 w-3.5 rounded-[2px] border border-[var(--sci)]" aria-hidden />
        <span className="font-medium text-[var(--sci)]">{t("peakMonth")}</span> / <span className="font-medium text-[var(--sci)]">{t("recordYear")}</span>
      </span>
      <span>{t("regimes")}: R1 Terra · R2 Terra+Aqua · R3 MODIS+VIIRS</span>
    </div>
  );
}

const PHASE_ORDER: EnsoPhase[] = ["el_nino", "neutral", "la_nina"];

function EnsoLegend({ available, on, onToggle }: { available: boolean; on: boolean; onToggle: () => void }) {
  const { t } = useI18n();
  const { theme } = useTheme();
  const pal = getThemePalette(theme);
  return (
    <div className="t-caption mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1.5 px-1">
      <button
        aria-pressed={available && on}
        disabled={!available}
        onClick={onToggle}
        className="-ml-1 flex h-6 items-center gap-2 rounded-md px-1 text-[var(--text-2)] transition-colors duration-150 hover:text-[var(--text-1)] disabled:cursor-not-allowed disabled:opacity-50 cursor-pointer"
      >
        <Switch on={available && on} />
        {t("ensoBand")}
      </button>
      {available ? (
        PHASE_ORDER.map((p) => (
          <span key={p} className="flex items-center gap-1.5">
            <span className="h-[3px] w-4 rounded-full" style={{ background: pal.enso[p] }} aria-hidden />
            {t(PHASE_LABEL[p])}
            <span className="num">({p === "el_nino" ? "ONI ≥ +0.5" : p === "la_nina" ? "ONI ≤ −0.5" : "±0.5"})</span>
          </span>
        ))
      ) : (
        <span>{t("ensoMissing")}</span>
      )}
    </div>
  );
}
