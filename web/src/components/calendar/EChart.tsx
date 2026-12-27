"use client";

import { useEffect, useRef } from "react";
import * as echarts from "echarts/core";
import { BarChart, CustomChart, HeatmapChart, LineChart } from "echarts/charts";
import {
  AriaComponent,
  GridComponent,
  LegendComponent,
  MarkAreaComponent,
  MarkLineComponent,
  TooltipComponent,
  VisualMapComponent,
} from "echarts/components";
import { CanvasRenderer } from "echarts/renderers";
import { Camera } from "lucide-react";
import { useI18n } from "@/lib/i18n";
import { useTheme } from "@/lib/theme";

echarts.use([
  HeatmapChart,
  LineChart,
  BarChart,
  CustomChart,
  GridComponent,
  VisualMapComponent,
  TooltipComponent,
  MarkAreaComponent,
  MarkLineComponent,
  LegendComponent,
  AriaComponent,
  CanvasRenderer,
]);

export type EChartsOption = echarts.EChartsCoreOption;
export interface EChartClick {
  seriesId?: string;
  seriesIndex?: number;
  data?: unknown;
  event?: { offsetX: number; offsetY: number };
}

interface Props {
  option: EChartsOption;
  className?: string;
  style?: React.CSSProperties;
  ariaLabel: string;
  onClick?: (p: EChartClick) => void;
  /** When set, shows a compact Save PNG button exporting a 2x crisp PNG snapshot. */
  exportName?: string;
}

/** Minimal ECharts wrapper (tree-shaken core, resize-aware, optional 2x PNG export). */
export function EChart({ option, className, style, ariaLabel, onClick, exportName }: Props) {
  const ref = useRef<HTMLDivElement>(null);
  const chartRef = useRef<echarts.ECharts | null>(null);
  const clickRef = useRef(onClick);
  const { t } = useI18n();
  const { theme } = useTheme();

  useEffect(() => {
    clickRef.current = onClick;
  }, [onClick]);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const chart = echarts.init(el, undefined, { renderer: "canvas" });
    chartRef.current = chart;
    if (process.env.NODE_ENV !== "production") {
      const w = window as unknown as { __charts?: echarts.ECharts[] };
      (w.__charts ??= []).push(chart);
    }
    chart.on("click", (p) => {
      const ev = (p as unknown as { event?: { offsetX: number; offsetY: number } }).event;
      clickRef.current?.({
        seriesId: (p as { seriesId?: string }).seriesId,
        seriesIndex: p.seriesIndex,
        data: p.data,
        event: ev ? { offsetX: ev.offsetX, offsetY: ev.offsetY } : undefined,
      });
    });
    const ro = new ResizeObserver(() => chart.resize());
    ro.observe(el);
    return () => {
      ro.disconnect();
      chart.dispose();
      chartRef.current = null;
    };
  }, []);

  useEffect(() => {
    chartRef.current?.setOption(option, { notMerge: true });
  }, [option]);

  const downloadPng = () => {
    const chart = chartRef.current;
    if (!chart || !exportName) return;
    const url = chart.getDataURL({
      type: "png",
      pixelRatio: 2,
      backgroundColor: theme === "light" ? "#f4f8ff" : "#04112b",
    });
    const a = document.createElement("a");
    a.href = url;
    a.download = exportName.endsWith(".png") ? exportName : `${exportName}.png`;
    document.body.appendChild(a);
    a.click();
    a.remove();
  };

  if (!exportName) {
    return <div ref={ref} className={className} style={style} role="img" aria-label={ariaLabel} />;
  }

  return (
    <div className="group relative w-full">
      <div ref={ref} className={className} style={style} role="img" aria-label={ariaLabel} />
      <button
        type="button"
        onClick={downloadPng}
        title={t("exportPng")}
        aria-label={t("exportPng")}
        className="btn btn-quiet !h-6.5 !px-2 !text-[10.5px] absolute top-0 left-0 z-10 opacity-75 transition-opacity group-hover:opacity-100"
      >
        <Camera className="size-3 text-[var(--sci)]" aria-hidden />
        <span className="hidden sm:inline">PNG</span>
      </button>
    </div>
  );
}
