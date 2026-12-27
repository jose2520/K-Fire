"use client";

import { ClimateCard } from "./ClimateCard";
import { InfoTip } from "@/components/ui/InfoTip";
import { useRegionAnalytics } from "@/lib/analytics";
import { useI18n, type DictKey } from "@/lib/i18n";
import { activeSatellites, fmt, fmtSigned, regimeFor } from "@/lib/series";
import { useStore, type Layers } from "@/lib/store";

function Stat({ label, value, sub, accent, info }: { label: string; value: string; sub?: string; accent?: boolean; info?: DictKey }) {
  return (
    <div className={`stat-card flex flex-col gap-1 px-3.5 py-3 ${accent ? "stat-card-alert" : ""}`}>
      <p className="t-label flex items-center gap-1">
        {label}
        {info && <InfoTip k={info} label={label} />}
      </p>
      <p className={`t-figure num ${accent ? "!text-[var(--sci)] drop-shadow-[0_0_12px_var(--sci-glow)]" : ""}`}>{value}</p>
      {sub && <p className="t-caption num font-mono">{sub}</p>}
    </div>
  );
}

export function Switch({ on }: { on: boolean }) {
  return (
    <span
      aria-hidden
      className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full border transition-all duration-200 ${on
        ? "border-white/30 bg-[linear-gradient(135deg,#0099ff_0%,#0b57f5_100%)] shadow-[0_0_12px_var(--sci-glow)]"
        : "border-[var(--line-strong)] bg-[var(--ink-2)]"
        }`}
    >
      <span
        className={`absolute size-3.5 rounded-full transition-transform duration-200 ${on ? "translate-x-[17px] bg-white shadow-sm" : "translate-x-[2px] bg-[var(--text-3)]"
          }`}
      />
    </span>
  );
}

const LAYERS: { key: keyof Layers; label: DictKey }[] = [
  { key: "cells", label: "layerCells" },
  { key: "outline", label: "layerOutline" },
  { key: "boundaries", label: "layerBoundaries" },
  { key: "wind", label: "layerWind" },
  { key: "basemap", label: "layerBasemap" },
];

export function Counters() {
  const { state, dispatch } = useStore();
  const a = useRegionAnalytics();
  const { t, monthLong, monthShort } = useI18n();
  const sel = a.selected;
  const an = a.anomaly;
  const sats = sel ? activeSatellites(sel.year, sel.month) : [];

  return (
    <aside aria-label={t("indicators")} className="glass-panel hud-frame flex flex-col rounded-[20px]">
      <div className="px-5 pt-4.5 pb-4">
        <h2 className="t-kicker mb-3 flex items-center gap-1.5">
          <span className="neon-dot" aria-hidden />
          {t("indicators")}
        </h2>
        {!state.regionId ? (
          <p className="text-[13.5px] text-[var(--text-2)]">{t("selectRegionPrompt")}</p>
        ) : !a.rows ? (
          <p className="text-[13px] text-[var(--text-3)]">{a.monthly == null ? t("loading") : t("notGenerated")}</p>
        ) : (
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            <Stat
              label={`${t("selectedMonth")}${sel ? ` · ${monthShort(sel.month)} ${sel.year}` : ""}`}
              value={an?.diff != null ? fmtSigned(an.diff, 0) : "—"}
              sub={
                an?.value != null
                  ? `${fmt(an.value, 0)} vs ${fmt(an.median, 0)} · ${an.percentile != null ? `P${fmt(an.percentile, 0)}` : "—"} · ${t("basedOnYears", { n: an.nYears })}`
                  : t("noSensor")
              }
              accent={an?.percentile != null && an.percentile >= 90}
              info="infoPercentile"
            />
            {sel && (
              <Stat
                label={t("periodTotal", { year: sel.year })}
                value={fmt(a.selectedYearTotal?.total, 0)}
                sub={a.selectedYearTotal ? `${a.selectedYearTotal.months}/12 ${t("months")} · ${t("unit")}` : undefined}
                info="infoViirsEq"
              />
            )}
            <div className="stat-card grid grid-cols-2 gap-x-4 px-3.5 py-3">
              <div className="flex flex-col gap-1">
                <p className="t-label flex items-center gap-1">
                  {t("peakMonth")} <InfoTip k="infoPeak" label={t("peakMonth")} />
                </p>
                <p className="font-display text-[16px] font-bold text-[var(--text-1)]">{a.peak ? monthLong(a.peak) : "—"}</p>
              </div>
              <div className="flex flex-col gap-1">
                <p className="t-label flex items-center gap-1">
                  {t("seasonLength")} <InfoTip k="infoSeason" label={t("seasonLength")} />
                </p>
                <p className="num font-display text-[16px] font-bold text-[var(--text-1)]">
                  {a.season.length ? `${a.season.length} ${t("months")}` : "—"}
                </p>
              </div>
              {a.season.length > 0 && (
                <p className="t-caption col-span-2 mt-1.5 font-mono">{a.season.map((m) => monthShort(m)).join(" · ")}</p>
              )}
            </div>
            <Stat
              label={t("recordYear")}
              value={a.record ? String(a.record.year) : "—"}
              sub={
                a.record
                  ? `${fmt(a.record.total, 0)} ${t("unit")} (${t("harmonized").toLowerCase()})${a.record.months < 12 ? ` · ${a.record.months}/12 ${t("months")}` : ""
                  }`
                  : undefined
              }
              info="infoRecord"
            />
            {sel && (
              <div className="stat-card flex flex-col gap-2 px-3.5 py-3 sm:col-span-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="t-label flex items-center gap-1">
                    {t("activeSatellites")} · {monthShort(sel.month)} {sel.year}
                    <InfoTip k="infoSatellites" label={t("activeSatellites")} />
                  </p>
                  <span className="rounded-full border border-[var(--line)] bg-[var(--ink-3)]/50 px-2 py-0.5 font-mono text-[10px] font-bold text-[var(--sci)]">
                    {t("regimeLabel")} {a.selectedRow?.regime ?? regimeFor(sel.year, sel.month) ?? "—"}
                  </span>
                </div>
                <ul className="flex flex-wrap gap-1.5">
                  {sats.map((s) => (
                    <li
                      key={s.name}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--line-strong)] bg-[var(--sci-soft)] px-2.5 py-0.5 font-mono text-[11px] font-semibold text-[var(--text-1)]"
                    >
                      <span className="size-1.5 rounded-full bg-[var(--sci)] shadow-[0_0_6px_var(--sci)]" aria-hidden />
                      {s.name}
                      {s.note && (
                        <span className="text-[var(--text-3)]"> ({s.note === "until Nov 2" ? t("satUntilNov2") : s.note})</span>
                      )}
                    </li>
                  ))}
                </ul>
                {a.selectedRow?.source && (
                  <p className="t-caption font-mono">
                    {t("sourceSat")}: <span className="text-[var(--text-2)]">{a.selectedRow.source}</span>
                  </p>
                )}
              </div>
            )}
          </div>
        )}
      </div>

      {state.regionId && <ClimateCard regionId={state.regionId} />}

      <div className="border-t border-[var(--line)] px-4.5 pt-3.5 pb-4">
        <h2 className="t-kicker mb-2.5 flex items-center gap-1.5">
          <span className="neon-dot" aria-hidden />
          {t("layers")}
        </h2>
        <ul className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
          {LAYERS.map((l) => {
            const on = state.layers[l.key];
            return (
              <li key={l.key}>
                <button
                  aria-pressed={on}
                  onClick={() => dispatch({ type: "toggleLayer", layer: l.key })}
                  className={`flex h-9 w-full items-center justify-between gap-2 rounded-xl border px-3 text-left text-[11.5px] transition-all duration-150 cursor-pointer ${
                    on
                      ? "border-[var(--line-strong)] bg-[var(--sci-soft)]/70 font-semibold text-[var(--text-1)]"
                      : "border-[var(--line-subtle)] bg-[var(--ink-2)]/50 text-[var(--text-2)] hover:border-[var(--line)] hover:bg-[var(--surface-hover)] hover:text-[var(--text-1)]"
                  }`}
                >
                  <span className="truncate">{t(l.label)}</span>
                  <Switch on={on} />
                </button>
              </li>
            );
          })}
        </ul>
      </div>
    </aside>
  );
}
