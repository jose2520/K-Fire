"use client";

import { useEffect, useMemo, useState } from "react";
import { GitCompareArrows, X } from "lucide-react";
import { EChart, type EChartsOption } from "./EChart";
import { loadMonthly } from "@/lib/data";
import { countryFlag } from "@/lib/global";
import { useI18n } from "@/lib/i18n";
import { getThemePalette } from "@/lib/palette";
import { FIRST_YEAR, VIIRS_START_YEAR, fmt } from "@/lib/series";
import { useRegion, useStore } from "@/lib/store";
import { useTheme } from "@/lib/theme";
import type { DisplayMode, MonthlyRow, Region } from "@/lib/types";

const d = (y: number, m: number) => `${y}-${String(m).padStart(2, "0")}-01`;

function meanBaseline(rows: MonthlyRow[]): number | null {
  const vals = rows.filter((r) => r.year >= 2003 && r.year <= 2022 && r.harmonized != null).map((r) => r.harmonized as number);
  if (!vals.length) return null;
  const mean = vals.reduce((s, x) => s + x, 0) / vals.length;
  return mean > 0 ? mean : null;
}

export function TimeSeries({ rows, mode, regionId }: { rows: MonthlyRow[]; mode: DisplayMode; regionId?: string }) {
  const { t } = useI18n();
  const { theme } = useTheme();
  const { regions } = useStore();
  const current = useRegion();
  const pal = useMemo(() => getThemePalette(theme), [theme]);

  const [compareId, setCompareId] = useState<string>("");
  const [compareRows, setCompareRows] = useState<MonthlyRow[] | null>(null);
  const [normalized, setNormalized] = useState(true);

  useEffect(() => {
    if (!compareId) return;
    let alive = true;
    loadMonthly(compareId).then((res) => {
      if (alive) setCompareRows(res.status === "ok" ? res.data : null);
    });
    return () => {
      alive = false;
    };
  }, [compareId]);

  const activeCompareRows = compareId ? compareRows : null;

  const compareChoices = useMemo(() => {
    if (regions?.status !== "ok") return [];
    const list = regions.data.filter((r) => r.id !== regionId);
    // Prioritize Colombia HD departments + popular global countries so the dropdown is fast & focused.
    const kfire = list.filter((r) => r.origin !== "global");
    const globalCountries = list
      .filter((r) => r.origin === "global" && (r.kind === "country" || r.kind === "world"))
      .sort((a, b) => a.name.localeCompare(b.name));
    return [...kfire, ...globalCountries];
  }, [regions, regionId]);

  const compareRegion: Region | undefined = useMemo(
    () => (compareId && regions?.status === "ok" ? regions.data.find((r) => r.id === compareId) : undefined),
    [compareId, regions],
  );

  const option = useMemo<EChartsOption>(() => {
    const { ui, series: sCol, accent } = pal;
    const sorted = [...rows].filter((r) => r.year >= FIRST_YEAR).sort((a, b) => a.year - b.year || a.month - b.month);
    const series: unknown[] = [];
    const legend: string[] = [];
    const comparing = mode === "harmonized" && !!compareId && !!activeCompareRows;

    if (mode === "raw") {
      legend.push(t("modisRaw"), t("viirsRaw"));
      series.push(
        {
          name: t("modisRaw"),
          type: "line",
          showSymbol: false,
          lineStyle: { width: 1.6, color: sCol.modis },
          itemStyle: { color: sCol.modis },
          connectNulls: false,
          data: sorted.filter((r) => r.year < VIIRS_START_YEAR).map((r) => [d(r.year, r.month), r.raw_modis ?? null]),
        },
        {
          name: t("viirsRaw"),
          type: "line",
          showSymbol: false,
          lineStyle: { width: 1.6, color: sCol.viirs },
          itemStyle: { color: sCol.viirs },
          connectNulls: false,
          data: sorted.filter((r) => r.year >= VIIRS_START_YEAR).map((r) => [d(r.year, r.month), r.raw_viirs ?? null]),
        },
      );
    } else if (comparing && activeCompareRows) {
      const baseA = normalized ? meanBaseline(sorted) : null;
      const cmpSorted = [...activeCompareRows].filter((r) => r.year >= FIRST_YEAR).sort((a, b) => a.year - b.year || a.month - b.month);
      const baseB = normalized ? meanBaseline(cmpSorted) : null;
      const nameA = current?.name ?? regionId ?? t("harmonized");
      const nameB = compareRegion?.name ?? compareId;
      legend.push(nameA, nameB);
      series.push(
        {
          name: nameA,
          type: "line",
          showSymbol: false,
          lineStyle: { width: 2, color: sCol.harmonized },
          itemStyle: { color: sCol.harmonized },
          connectNulls: false,
          data: sorted.map((r) => [
            d(r.year, r.month),
            r.harmonized == null ? null : baseA ? Number(((r.harmonized / baseA) * 100).toFixed(1)) : r.harmonized,
          ]),
        },
        {
          name: nameB,
          type: "line",
          showSymbol: false,
          lineStyle: { width: 1.8, color: accent, type: "solid" },
          itemStyle: { color: accent },
          connectNulls: false,
          data: cmpSorted.map((r) => [
            d(r.year, r.month),
            r.harmonized == null ? null : baseB ? Number(((r.harmonized / baseB) * 100).toFixed(1)) : r.harmonized,
          ]),
        },
      );
    } else {
      legend.push(t("harmonized"), t("band"));
      series.push(
        {
          name: "p5",
          type: "line",
          stack: "band",
          symbol: "none",
          lineStyle: { opacity: 0 },
          tooltip: { show: false },
          data: sorted.map((r) => [d(r.year, r.month), r.harmonized_p5 ?? null]),
        },
        {
          name: t("band"),
          type: "line",
          stack: "band",
          symbol: "none",
          lineStyle: { opacity: 0 },
          itemStyle: { color: sCol.harmonized },
          areaStyle: { color: sCol.harmonized, opacity: 0.16 },
          data: sorted.map((r) => [
            d(r.year, r.month),
            r.harmonized_p95 != null && r.harmonized_p5 != null ? r.harmonized_p95 - r.harmonized_p5 : null,
          ]),
        },
        {
          name: t("harmonized"),
          type: "line",
          showSymbol: false,
          lineStyle: { width: 1.8, color: sCol.harmonized },
          itemStyle: { color: sCol.harmonized },
          connectNulls: false,
          data: sorted.map((r) => [d(r.year, r.month), r.harmonized ?? null]),
        },
      );
    }
    const last = series[series.length - 1] as Record<string, unknown>;
    last.markLine = {
      silent: true,
      symbol: "none",
      lineStyle: { color: accent, type: [3, 3], width: 1.2, opacity: 0.7 },
      label: { formatter: "2012", color: accent, fontSize: 10, fontWeight: 600 },
      data: [{ xAxis: d(VIIRS_START_YEAR, 1) }],
    };
    return {
      animation: false,
      textStyle: { fontFamily: "var(--font-sans), system-ui, sans-serif" },
      grid: { left: 52, right: 14, top: 30, bottom: 24 },
      legend: { data: legend, top: 2, right: 0, textStyle: { color: ui.text2, fontSize: 11 }, itemHeight: 2, itemWidth: 14, icon: "rect" },
      tooltip: {
        trigger: "axis",
        backgroundColor: ui.tooltip,
        borderColor: ui.line,
        extraCssText: `border-radius:10px;box-shadow:${ui.tooltipShadow};font-variant-numeric:tabular-nums;`,
        textStyle: { color: ui.text1, fontSize: 12 },
        axisPointer: { lineStyle: { color: ui.line } },
        valueFormatter: (v: number | null) =>
          v == null ? t("noSensor") : comparing && normalized ? `${fmt(v, 0)} (idx)` : fmt(v, 1),
      },
      xAxis: {
        type: "time",
        axisLabel: { color: ui.text3, fontSize: 10 },
        axisLine: { lineStyle: { color: ui.line } },
        axisTick: { show: false },
      },
      yAxis: {
        type: "value",
        axisLabel: {
          color: ui.text3,
          fontSize: 10,
          formatter: (v: number) => (comparing && normalized ? `${v}` : v >= 1000 ? `${v / 1000}k` : String(v)),
        },
        splitLine: { lineStyle: { color: ui.grid } },
      },
      series,
    };
  }, [rows, mode, t, pal, compareId, activeCompareRows, normalized, current, regionId, compareRegion]);

  return (
    <div className="flex flex-col gap-2">
      {mode === "harmonized" && compareChoices.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-2 text-[11.5px]">
          <div className="flex items-center gap-1.5">
            <GitCompareArrows className="size-3.5 text-[var(--sci)]" aria-hidden />
            <select
              aria-label={t("compareWith")}
              value={compareId}
              onChange={(e) => setCompareId(e.target.value)}
              className="surface-inset h-7 max-w-[13rem] rounded-lg px-2 text-[11.5px] font-medium text-[var(--text-1)] outline-none cursor-pointer"
            >
              <option value="" className="bg-[var(--option-bg)] text-[var(--text-3)]">
                {t("compareWith")}
              </option>
              {compareChoices.map((r) => (
                <option key={r.id} value={r.id} className="bg-[var(--option-bg)] text-[var(--text-1)]">
                  {countryFlag(r.country)} {r.name}
                </option>
              ))}
            </select>
            {compareId && (
              <button
                type="button"
                className="btn btn-quiet btn-icon !size-6.5"
                title={t("compareClear")}
                aria-label={t("compareClear")}
                onClick={() => setCompareId("")}
              >
                <X className="size-3" />
              </button>
            )}
          </div>
          {compareId && (
            <div role="group" className="seg">
              <button aria-pressed={normalized} className="!h-6 !px-2 !text-[10.5px]" onClick={() => setNormalized(true)}>
                {t("compareNorm")}
              </button>
              <button aria-pressed={!normalized} className="!h-6 !px-2 !text-[10.5px]" onClick={() => setNormalized(false)}>
                {t("compareAbs")}
              </button>
            </div>
          )}
        </div>
      )}

      <EChart
        option={option}
        style={{ width: "100%", height: 200 }}
        exportName={`kfire_${regionId ?? "series"}_${mode}`}
        ariaLabel={`${t("timeSeries")} (${mode === "raw" ? t("raw") : t("harmonized")})`}
      />
    </div>
  );
}
