"use client";

import { useMemo } from "react";
import { InfoTip } from "@/components/ui/InfoTip";
import type { DictKey } from "@/lib/i18n";
import { FlaskConical } from "lucide-react";
import { DataState } from "./DataState";
import { EChart, type EChartsOption } from "@/components/calendar/EChart";
import { useRegionAnalytics } from "@/lib/analytics";
import { ALERT_THRESHOLDS } from "@/lib/contract";
import { loadForecast, loadGlobalOutlook } from "@/lib/data";
import { useI18n, type Lang } from "@/lib/i18n";
import { ALERT, getThemePalette, type ThemePalette } from "@/lib/palette";
import { fmt } from "@/lib/series";
import { useLoad, useRegion, useStore } from "@/lib/store";
import { useTheme } from "@/lib/theme";
import type { AlertLevel, Forecast, MonthlyRow, YearMonth } from "@/lib/types";

const COPY = {
  en: {
    kicker: "K-Fire · Forecast Engine",
    title: "Predictive lab",
    experimental: "Experimental — statistical outlook, not an operational warning",
    pick: "Choose a region on the left to open its backtest and 3-month outlook.",
    model: "Model",
    backtest: "Backtest: does the old record predict the new one?",
    backtestBody:
      "A seasonal model is fitted only on the harmonized 2001–2015 series, then asked to predict 2016 onward, a period dominated by VIIRS. If the harmonization works, the observed series should mostly stay inside the model's band.",
    observed: "Observed (harmonized)",
    predicted: "Predicted",
    band: "{p}% interval",
    train: "Train",
    test: "Test",
    mape: "Mean abs. % error (test)",
    coverage: "Inside the {p}% interval",
    nominal: "nominal {p}%",
    testMonths: "Test months",
    trainPeriod: "Training period",
    outlook: "Next 3 months",
    outlookBody:
      "The same model refitted on all years. Probabilities are for the month's fire anomaly (HFAI z) exceeding 1 (moderate) and 2 (critical).",
    month: "Month",
    expected: "Expected",
    range: "{p}% range",
    pz1: "P(z > 1)",
    pz2: "P(z > 2)",
    alert: "Alert",
    yellow: "Yellow",
    red: "Red",
    none: "None",
    thresholds: `Yellow when P(z > 1) > ${ALERT_THRESHOLDS.yellow * 100}%, Red when P(z > 2) > ${ALERT_THRESHOLDS.red * 100}% (thresholds from the team report).`,
    noOutlook: "No outlook published for this region.",
    unit: "fire cell-days, VIIRS S-NPP equivalent (estimated)",
    worst: "Strongest outlook signal",
    globalNote: "SARIMA backtests are published for K-Fire's 35 Colombia HD regions; below is the published 3-month global statistical outlook (Fire Harmony / NASA FIRMS climatic-driver model).",
    globalNoOutlook: "No 3-month statistical outlook is published for this region yet (insufficient seasonal signal). Open Colombia or Vichada for the full SARIMA backtest.",
    globalModelName: "Global Climatic-Driver Logistic Outlook (Fire Harmony)",
    globalProb: "P(above normal)",
    globalClim: "Normal baseline",
    globalBss: "Skill (BSS)",
    globalTested: "Out-of-sample months",
    globalExplain: "Probability that monthly harmonized fire activity exceeds the regional median, tested out-of-sample across historical months. Positive Brier Skill Score (BSS) beats climatology.",
    openVichada: "Open Vichada (CO-VID)",
    openColombia: "Open Colombia (CO)",
  },
  es: {
    kicker: "K-Fire · Motor Predictivo",
    title: "Laboratorio predictivo",
    experimental: "Experimental — perspectiva estadística, no es una alerta operativa",
    pick: "Elige una región a la izquierda para ver su backtest y la perspectiva a 3 meses.",
    model: "Modelo",
    backtest: "Backtest: ¿el registro antiguo predice el nuevo?",
    backtestBody:
      "Un modelo estacional se ajusta solo con la serie armonizada 2001–2015 y luego predice desde 2016, un período dominado por VIIRS. Si la armonización funciona, la serie observada debería quedar casi siempre dentro de la banda del modelo.",
    observed: "Observado (armonizado)",
    predicted: "Predicho",
    band: "Intervalo {p}%",
    train: "Entrenamiento",
    test: "Prueba",
    mape: "Error % absoluto medio (prueba)",
    coverage: "Dentro del intervalo {p}%",
    nominal: "nominal {p}%",
    testMonths: "Meses de prueba",
    trainPeriod: "Período de entrenamiento",
    outlook: "Próximos 3 meses",
    outlookBody:
      "El mismo modelo reajustado con todos los años. Las probabilidades son de que la anomalía de fuego del mes (HFAI z) supere 1 (moderada) y 2 (crítica).",
    month: "Mes",
    expected: "Esperado",
    range: "Rango {p}%",
    pz1: "P(z > 1)",
    pz2: "P(z > 2)",
    alert: "Alerta",
    yellow: "Amarilla",
    red: "Roja",
    none: "Ninguna",
    thresholds: `Amarilla si P(z > 1) > ${ALERT_THRESHOLDS.yellow * 100}%, Roja si P(z > 2) > ${ALERT_THRESHOLDS.red * 100}% (umbrales del informe del equipo).`,
    noOutlook: "No hay perspectiva publicada para esta región.",
    unit: "celdas-día con fuego, equivalente VIIRS S-NPP (estimado)",
    worst: "Señal más fuerte de la perspectiva",
    globalNote: "Los backtests SARIMA están publicados para las 35 regiones HD nativas de Colombia; abajo se muestra la perspectiva estadística global a 3 meses (modelo climático Fire Harmony / NASA FIRMS).",
    globalNoOutlook: "Aún no hay perspectiva estadística a 3 meses publicada para esta región (señal estacional insuficiente). Abre Colombia o Vichada para ver el backtest SARIMA completo.",
    globalModelName: "Perspectiva Logística Climática Global (Fire Harmony)",
    globalProb: "P(sobre lo normal)",
    globalClim: "Base climatológica",
    globalBss: "Habilidad (BSS)",
    globalTested: "Meses validados",
    globalExplain: "Probabilidad de que la actividad mensual armonizada supere la mediana regional, validada fuera de muestra. Un Brier Skill Score (BSS) positivo supera a la climatología.",
    openVichada: "Abrir Vichada (CO-VID)",
    openColombia: "Abrir Colombia (CO)",
  },
} satisfies Record<Lang, Record<string, string>>;

type Copy = (typeof COPY)["en"];
const fill = (s: string, p: number) => s.replaceAll("{p}", fmt(p * 100, 0));
const d = (t: YearMonth) => `${t.year}-${String(t.month).padStart(2, "0")}-01`;
const pct = (v: number | null) => (v == null ? "—" : `${fmt(v * 100, 0)}%`);

function chartChrome(pal: ThemePalette) {
  const { ui } = pal;
  return {
    tooltipBase: {
      trigger: "axis",
      backgroundColor: ui.tooltip,
      borderColor: ui.line,
      extraCssText: `border-radius:10px;box-shadow:${ui.tooltipShadow};font-variant-numeric:tabular-nums;`,
      textStyle: { color: ui.text1, fontSize: 12 },
      axisPointer: { lineStyle: { color: ui.line } },
    },
    axes: {
      xAxis: { type: "time", axisLabel: { color: ui.text3, fontSize: 10 }, axisLine: { lineStyle: { color: ui.line } }, axisTick: { show: false } },
      yAxis: {
        type: "value",
        axisLabel: { color: ui.text3, fontSize: 10, formatter: (v: number) => (v >= 1000 ? `${v / 1000}k` : String(v)) },
        splitLine: { lineStyle: { color: ui.grid } },
      },
    },
  };
}

export function AlertBadge({ level, c }: { level: AlertLevel | null; c: Pick<Copy, "yellow" | "red" | "none"> }) {
  if (!level) return <span className="text-[var(--text-3)]">{c.none}</span>;
  const color = ALERT[level];
  return (
    <span
      className="inline-flex h-5.5 items-center gap-1.5 rounded-full border px-2 text-[11px] font-semibold"
      style={{ borderColor: `${color}70`, color, background: `${color}18` }}
    >
      <span className="size-1.5 rounded-full" style={{ background: color }} aria-hidden />
      {level === "red" ? c.red : c.yellow}
    </span>
  );
}

function bandSeries(name: string, pts: { t: YearMonth; lo: number | null; hi: number | null }[], bandColor: string) {
  return [
    {
      name: "lo",
      type: "line",
      stack: name,
      symbol: "none",
      lineStyle: { opacity: 0 },
      tooltip: { show: false },
      data: pts.map((p) => [d(p.t), p.lo]),
    },
    {
      name,
      type: "line",
      stack: name,
      symbol: "none",
      lineStyle: { opacity: 0 },
      itemStyle: { color: bandColor },
      areaStyle: { color: bandColor, opacity: 1 },
      tooltip: { show: false },
      data: pts.map((p) => [d(p.t), p.lo != null && p.hi != null ? p.hi - p.lo : null]),
    },
  ];
}

function BacktestChart({ f, rows, c, pal }: { f: Forecast; rows: MonthlyRow[] | null; c: Copy; pal: ThemePalette }) {
  const option = useMemo<EChartsOption>(() => {
    const { ui, model, series: sCol, accent } = pal;
    const { tooltipBase, axes } = chartChrome(pal);
    const iv = f.metrics.interval;
    const testStart: YearMonth = f.metrics.train_end
      ? f.metrics.train_end.month === 12
        ? { year: f.metrics.train_end.year + 1, month: 1 }
        : { year: f.metrics.train_end.year, month: f.metrics.train_end.month + 1 }
      : (f.backtest[0] ?? { year: 2016, month: 1 });
    const observed = rows
      ? [...rows].sort((a, b) => a.year - b.year || a.month - b.month).map((r) => [d(r), r.harmonized ?? null])
      : f.backtest.map((b) => [d(b), b.observed]);
    const firstObs = rows?.length ? d(rows.reduce((a, b) => (a.year * 12 + a.month <= b.year * 12 + b.month ? a : b))) : d(f.backtest[0]);
    return {
      animation: false,
      textStyle: { fontFamily: "var(--font-sans), system-ui, sans-serif" },
      grid: { left: 48, right: 14, top: 30, bottom: 24 },
      legend: {
        data: [c.observed, c.predicted, fill(c.band, iv)],
        top: 0,
        right: 0,
        textStyle: { color: ui.text2, fontSize: 11 },
        itemHeight: 2,
        itemWidth: 14,
        icon: "rect",
      },
      tooltip: { ...tooltipBase, valueFormatter: (v: number | null) => fmt(v, 0) },
      ...axes,
      series: [
        ...bandSeries(fill(c.band, iv), f.backtest.map((b) => ({ t: b, lo: b.lo, hi: b.hi })), model.band),
        {
          name: c.predicted,
          type: "line",
          showSymbol: false,
          lineStyle: { width: 1.5, color: model.line, type: [4, 3] },
          itemStyle: { color: model.line },
          data: f.backtest.map((b) => [d(b), b.predicted]),
        },
        {
          name: c.observed,
          type: "line",
          showSymbol: false,
          connectNulls: false,
          lineStyle: { width: 1.7, color: sCol.harmonized },
          itemStyle: { color: sCol.harmonized },
          data: observed,
          markArea: {
            silent: true,
            itemStyle: { color: model.train },
            label: { color: ui.text3, fontSize: 10, position: "insideTopLeft" },
            data: [[{ xAxis: firstObs, name: c.train }, { xAxis: d(testStart) }]],
          },
          markLine: {
            silent: true,
            symbol: "none",
            lineStyle: { color: accent, type: [3, 3], width: 1.2, opacity: 0.7 },
            label: { formatter: `${c.test} · ${testStart.year}`, color: accent, fontSize: 10, fontWeight: 600, position: "insideEndTop" },
            data: [{ xAxis: d(testStart) }],
          },
        },
      ],
    };
  }, [f, rows, c, pal]);
  return <EChart option={option} style={{ width: "100%", height: 250 }} ariaLabel={c.backtest} />;
}

function OutlookChart({ f, rows, c, pal }: { f: Forecast; rows: MonthlyRow[] | null; c: Copy; pal: ThemePalette }) {
  const option = useMemo<EChartsOption>(() => {
    const { ui, model, series: sCol } = pal;
    const { tooltipBase, axes } = chartChrome(pal);
    const iv = f.metrics.interval;
    const recent = (rows ? [...rows] : [])
      .filter((r) => r.harmonized != null)
      .sort((a, b) => a.year - b.year || a.month - b.month)
      .slice(-24);
    return {
      animation: false,
      textStyle: { fontFamily: "var(--font-sans), system-ui, sans-serif" },
      grid: { left: 48, right: 14, top: 30, bottom: 24 },
      legend: {
        data: [c.observed, c.expected, fill(c.range, iv)],
        top: 0,
        right: 0,
        textStyle: { color: ui.text2, fontSize: 11 },
        itemHeight: 2,
        itemWidth: 14,
        icon: "rect",
      },
      tooltip: { ...tooltipBase, valueFormatter: (v: number | null) => fmt(v, 0) },
      ...axes,
      series: [
        ...bandSeries(fill(c.range, iv), f.outlook.map((o) => ({ t: o, lo: o.lo, hi: o.hi })), model.band),
        {
          name: c.observed,
          type: "line",
          showSymbol: false,
          lineStyle: { width: 1.7, color: sCol.harmonized },
          itemStyle: { color: sCol.harmonized },
          data: recent.map((r) => [d(r), r.harmonized]),
        },
        {
          name: c.expected,
          type: "line",
          symbol: "circle",
          symbolSize: 6,
          lineStyle: { width: 1.5, color: model.line, type: [4, 3] },
          itemStyle: { color: model.line },
          data: f.outlook.map((o) => [d(o), o.predicted]),
        },
      ],
    };
  }, [f, rows, c, pal]);
  return <EChart option={option} style={{ width: "100%", height: 210 }} ariaLabel={c.outlook} />;
}

function Metric({ label, value, sub, info }: { label: string; value: string; sub?: string; info?: DictKey }) {
  return (
    <div className="stat-card px-3.5 py-3">
      <p className="t-label flex items-center gap-1">
        {label}
        {info && <InfoTip k={info} label={label} />}
      </p>
      <p className="t-figure num mt-1 !text-[24px]">{value}</p>
      {sub && <p className="t-caption num mt-0.5 text-[var(--sci)]">{sub}</p>}
    </div>
  );
}

export function LabView() {
  const { lang, monthShort } = useI18n();
  const { theme } = useTheme();
  const pal = useMemo(() => getThemePalette(theme), [theme]);
  const c = COPY[lang];
  const { state, dispatch } = useStore();
  const region = useRegion();
  const a = useRegionAnalytics();
  const isGlobal = region?.origin === "global";
  const res = useLoad(state.regionId && !isGlobal ? `forecast:${state.regionId}` : null, () => loadForecast(state.regionId!));
  const gRes = useLoad(state.regionId && isGlobal ? `global-outlook:${state.regionId}` : null, () => loadGlobalOutlook(state.regionId!));
  const f = res?.status === "ok" ? res.data : null;
  const gOutlook = gRes?.status === "ok" ? gRes.data : null;
  const gAlert = (p: number): AlertLevel | null =>
    p > ALERT_THRESHOLDS.red ? "red" : p > ALERT_THRESHOLDS.yellow ? "yellow" : null;
  const worst: AlertLevel | null = f
    ? f.outlook.some((o) => o.alert === "red")
      ? "red"
      : f.outlook.some((o) => o.alert === "yellow")
        ? "yellow"
        : null
    : gOutlook
      ? gOutlook.some((o) => gAlert(o.p) === "red")
        ? "red"
        : gOutlook.some((o) => gAlert(o.p) === "yellow")
          ? "yellow"
          : null
      : null;
  const iv = f?.metrics.interval ?? 0.8;
  const trainEnd = f?.metrics.train_end;

  return (
    <article className="glass-panel panel-solid hud-frame pointer-events-auto mx-auto max-h-full w-full max-w-5xl overflow-y-auto rounded-[20px] px-6 py-6 text-[14px] leading-relaxed text-[var(--text-2)] sm:px-8 sm:py-7">
      <div className="flex flex-wrap items-start justify-between gap-x-6 gap-y-3">
        <div className="min-w-0">
          <div className="mb-1 flex items-center gap-1.5">
            <span className="neon-dot" aria-hidden />
            <span className="t-kicker">{c.kicker}</span>
          </div>
          <h2 className="font-display text-[26px] leading-tight font-bold tracking-tight text-[var(--text-1)]">
            {c.title}
            {region && <span className="ml-2 text-[17px] font-medium tracking-normal text-[var(--sci)]">{region.name}</span>}
          </h2>
          {f?.model && (
            <p className="t-caption mt-1">
              {c.model}: <span className="font-mono font-semibold text-[var(--sci)]">{f.model}</span>
            </p>
          )}
        </div>
        {((f && f.outlook.length > 0) || (gOutlook && gOutlook.length > 0)) && (
          <div className="flex items-center gap-2 text-[12px]">
            <span className="t-caption">{c.worst}</span>
            <AlertBadge level={worst} c={c} />
          </div>
        )}
      </div>

      <p className="mt-3.5 inline-flex items-center gap-2 rounded-full border border-[var(--warn-border)] bg-[var(--warn-bg)] px-3.5 py-1 text-[12px] font-semibold text-[var(--warn-text)]">
        <FlaskConical className="size-3.5 shrink-0" aria-hidden />
        {c.experimental}
      </p>

      {!state.regionId ? (
        <div className="stat-card mt-5 flex flex-col gap-3 p-4">
          <p className="text-[13.5px] text-[var(--text-2)]">{c.pick}</p>
          <div className="flex flex-wrap gap-2">
            <button type="button" className="btn btn-primary !h-8.5 !px-3.5 text-xs" onClick={() => dispatch({ type: "selectRegion", regionId: "CO-VID" })}>
              {c.openVichada}
            </button>
            <button type="button" className="btn !h-8.5 !px-3.5 text-xs" onClick={() => dispatch({ type: "selectRegion", regionId: "CO" })}>
              {c.openColombia}
            </button>
          </div>
        </div>
      ) : isGlobal ? (
        <div className="mt-5 flex flex-col gap-5">
          {gRes == null ? (
            <p className="t-caption">{c.globalModelName}…</p>
          ) : !gOutlook || gOutlook.length === 0 ? (
            <div className="stat-card flex flex-col gap-3 p-4">
              <p className="text-[13.5px] text-[var(--text-2)]">{c.globalNoOutlook}</p>
              <div className="flex flex-wrap gap-2">
                <button type="button" className="btn btn-primary !h-8.5 !px-3.5 text-xs" onClick={() => dispatch({ type: "selectRegion", regionId: "CO-VID" })}>
                  {c.openVichada}
                </button>
                <button type="button" className="btn !h-8.5 !px-3.5 text-xs" onClick={() => dispatch({ type: "selectRegion", regionId: "CO" })}>
                  {c.openColombia}
                </button>
              </div>
            </div>
          ) : (
            <>
              <div className="grid grid-cols-2 gap-2.5 md:grid-cols-3">
                <Metric label={c.model} value="Logistic" sub="Fire Harmony v1.0" />
                <Metric label={c.globalTested} value={fmt(gOutlook[0].n_tested, 0)} />
                <Metric
                  label={c.globalBss}
                  value={gOutlook[0].bss != null ? `${gOutlook[0].bss >= 0 ? "+" : ""}${fmt(gOutlook[0].bss, 2)}` : "—"}
                  sub={`Lead +1m`}
                />
              </div>
              <section className="border-t border-[var(--line)] pt-5">
                <h3 className="font-display flex items-center gap-1.5 text-[17px] font-bold tracking-tight text-[var(--text-1)]">
                  {c.outlook} <InfoTip k="infoOutlook" label={c.outlook} />
                </h3>
                <p className="mt-1 max-w-[72ch] text-[13.5px] text-[var(--text-2)]">{c.globalExplain}</p>
                <div className="mt-4 overflow-x-auto">
                  <table className="num w-full text-xs">
                    <thead className="text-[var(--text-3)]">
                      <tr>
                        <th className="py-1.5 text-left font-medium">{c.month}</th>
                        <th className="text-right font-medium">{c.globalProb}</th>
                        <th className="text-right font-medium">{c.globalClim}</th>
                        <th className="text-right font-medium">{c.globalBss}</th>
                        <th className="pl-3 text-left font-medium">{c.alert}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {gOutlook.map((o) => (
                        <tr key={`${o.target_yr}-${o.target_mo}`} className="border-t border-[var(--line)] transition-colors hover:bg-[var(--surface-hover)]">
                          <td className="py-2 whitespace-nowrap font-semibold text-[var(--text-1)]">
                            {monthShort(o.target_mo)} {o.target_yr}
                          </td>
                          <td className="text-right font-bold text-[var(--sci)]">{pct(o.p)}</td>
                          <td className="text-right text-[var(--text-3)]">{pct(o.p_clim)}</td>
                          <td className="text-right text-[var(--text-2)]">
                            {o.bss != null ? `${o.bss >= 0 ? "+" : ""}${fmt(o.bss, 2)}` : "—"}
                          </td>
                          <td className="pl-3">
                            <AlertBadge level={gAlert(o.p)} c={c} />
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <p className="t-caption mt-2.5">{c.globalNote}</p>
                <div className="mt-3 flex flex-wrap gap-2">
                  <button type="button" className="btn !h-8 !px-3 text-xs" onClick={() => dispatch({ type: "selectRegion", regionId: "CO-VID" })}>
                    {c.openVichada}
                  </button>
                  <button type="button" className="btn !h-8 !px-3 text-xs" onClick={() => dispatch({ type: "selectRegion", regionId: "CO" })}>
                    {c.openColombia}
                  </button>
                </div>
              </section>
            </>
          )}
        </div>
      ) : !f ? (
        <div className="mt-4">
          <DataState result={res} file={`/data/forecast/${state.regionId}.json`} />
        </div>
      ) : (
        <>
          <section className="mt-7">
            <h3 className="font-display text-[17px] font-bold tracking-tight text-[var(--text-1)]">{c.backtest}</h3>
            <p className="mt-1 max-w-[72ch] text-[13.5px] text-[var(--text-2)]">{c.backtestBody}</p>
            <div className="mt-4 grid grid-cols-2 gap-2.5 md:grid-cols-4">
              <Metric label={c.mape} value={pct(f.metrics.mape)} info="infoMape" />
              <Metric label={fill(c.coverage, iv)} value={pct(f.metrics.coverage)} sub={fill(c.nominal, iv)} info="infoCoverage" />
              <Metric label={c.testMonths} value={fmt(f.metrics.n_test ?? f.backtest.length, 0)} />
              <Metric label={c.trainPeriod} value={trainEnd ? `2001–${trainEnd.year}` : "—"} />
            </div>
            {f.backtest.length > 0 && (
              <div className="mt-4">
                <BacktestChart f={f} rows={a.rows} c={c} pal={pal} />
                <p className="t-caption">{c.unit}</p>
              </div>
            )}
          </section>

          <section className="mt-8 border-t border-[var(--line)] pt-6">
            <h3 className="font-display flex items-center gap-1.5 text-[17px] font-bold tracking-tight text-[var(--text-1)]">
              {c.outlook} <InfoTip k="infoOutlook" label={c.outlook} />
            </h3>
            <p className="mt-1 max-w-[72ch] text-[13.5px] text-[var(--text-2)]">{c.outlookBody}</p>
            {f.outlook.length === 0 ? (
              <p className="mt-3 text-[13px] text-[var(--text-3)]">{c.noOutlook}</p>
            ) : (
              <div className="mt-4 grid gap-x-6 gap-y-4 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]">
                <OutlookChart f={f} rows={a.rows} c={c} pal={pal} />
                <div className="min-w-0 overflow-x-auto">
                  <table className="num w-full text-xs">
                    <thead className="text-[var(--text-3)]">
                      <tr>
                        <th className="py-1.5 text-left font-medium">{c.month}</th>
                        <th className="text-right font-medium">{c.expected}</th>
                        <th className="text-right font-medium">{fill(c.range, iv)}</th>
                        <th className="text-right font-medium">{c.pz1}</th>
                        <th className="text-right font-medium">{c.pz2}</th>
                        <th className="pl-3 text-left font-medium">{c.alert}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {f.outlook.map((o) => (
                        <tr key={`${o.year}-${o.month}`} className="border-t border-[var(--line)] transition-colors hover:bg-[var(--surface-hover)]">
                          <td className="py-2 whitespace-nowrap font-semibold text-[var(--text-1)]">
                            {monthShort(o.month)} {o.year}
                          </td>
                          <td className="text-right font-bold text-[var(--sci)]">{fmt(o.predicted, 0)}</td>
                          <td className="text-right whitespace-nowrap text-[var(--text-3)]">
                            {fmt(o.lo, 0)}–{fmt(o.hi, 0)}
                          </td>
                          <td className="text-right text-[var(--text-2)]">{pct(o.p_above_z1)}</td>
                          <td className="text-right text-[var(--text-2)]">{pct(o.p_above_z2)}</td>
                          <td className="pl-3">
                            <AlertBadge level={o.alert} c={c} />
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  <p className="t-caption mt-2.5">{c.thresholds}</p>
                  <p className="t-caption mt-1 font-medium text-[var(--text-2)]">{c.experimental}</p>
                </div>
              </div>
            )}
          </section>
        </>
      )}
    </article>
  );
}
