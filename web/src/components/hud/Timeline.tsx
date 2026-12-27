"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Pause, Play } from "lucide-react";
import { useRegionAnalytics } from "@/lib/analytics";
import { useI18n } from "@/lib/i18n";
import { getThemePalette } from "@/lib/palette";
import { FIRST_YEAR, VIIRS_START_YEAR, displayValue, regimeFor } from "@/lib/series";
import { useStore } from "@/lib/store";
import { useTheme } from "@/lib/theme";

const W = 1000;
const H = 44;
const PAD = 3;
const SPEEDS = [1, 2, 4] as const;

/**
 * Bottom timeline: the whole harmonized record as one line, the raw record as a faint ghost
 * (so the 2012 jump vs the harmonized continuity is visible at a glance), a scrubber synced
 * with the calendar selection, and month-by-month playback that drives the map.
 */
export function Timeline() {
  const { state, dispatch } = useStore();
  const { t, monthShort } = useI18n();
  const { theme, isDark } = useTheme();
  const pal = getThemePalette(theme);
  const a = useRegionAnalytics();
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState<(typeof SPEEDS)[number]>(1);
  const svgRef = useRef<SVGSVGElement>(null);
  const dragging = useRef(false);

  const months = useMemo(
    () =>
      (a.rows ?? [])
        .filter((r) => r.year >= FIRST_YEAR && r.harmonized != null)
        .sort((x, y) => x.year - y.year || x.month - y.month),
    [a.rows],
  );
  const geom = useMemo(() => {
    if (months.length < 2) return null;
    const raw = months.map((r) => displayValue(r, "raw"));
    const harm = months.map((r) => r.harmonized as number);
    const max = Math.max(1, ...harm, ...raw.map((v) => v ?? 0));
    const x = (i: number) => (i / (months.length - 1)) * W;
    const y = (v: number) => H - PAD - (v / max) * (H - 2 * PAD);
    const line = (vals: (number | null)[]) => {
      let d = "";
      let pen = false;
      vals.forEach((v, i) => {
        if (v == null) {
          pen = false;
          return;
        }
        d += `${pen ? "L" : "M"}${x(i).toFixed(1)},${y(v).toFixed(1)}`;
        pen = true;
      });
      return d;
    };
    const harmD = line(harm);
    const seam = months.findIndex((r) => r.year >= VIIRS_START_YEAR);
    const years = months.map((r, i) => (r.month === 1 && r.year % 5 === 0 ? { i, year: r.year } : null)).filter((v) => v != null);
    return { rawD: line(raw), harmD, area: `${harmD}L${W},${H}L0,${H}Z`, x, seam, years };
  }, [months]);

  const sel = a.selected;
  const idx = sel ? months.findIndex((r) => r.year === sel.year && r.month === sel.month) : -1;

  const idxRef = useRef(idx);
  useEffect(() => {
    idxRef.current = idx;
  }, [idx]);
  useEffect(() => {
    if (!playing || months.length === 0) return;
    const id = window.setInterval(() => {
      const next = idxRef.current + 1;
      if (next >= months.length) {
        setPlaying(false);
        return;
      }
      dispatch({ type: "selectMonth", year: months[next].year, month: months[next].month });
    }, 900 / speed);
    return () => window.clearInterval(id);
  }, [playing, speed, months, dispatch]);

  if (!state.regionId || state.view !== "region" || state.tab !== "explore" || !geom) return null;

  const pick = (clientX: number) => {
    const el = svgRef.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    const i = Math.round(Math.max(0, Math.min(1, (clientX - r.left) / r.width)) * (months.length - 1));
    const m = months[i];
    if (m) dispatch({ type: "selectMonth", year: m.year, month: m.month });
  };
  const step = (d: number) => {
    const m = months[Math.max(0, Math.min(months.length - 1, (idx < 0 ? months.length - 1 : idx) + d))];
    if (m) dispatch({ type: "selectMonth", year: m.year, month: m.month });
  };
  const togglePlay = () => {
    if (!playing && idx >= months.length - 1) {
      const m = months[0];
      dispatch({ type: "selectMonth", year: m.year, month: m.month });
    }
    setPlaying((p) => !p);
  };
  const sx = idx >= 0 ? geom.x(idx) : null;
  const regime = sel ? regimeFor(sel.year, sel.month) : null;

  return (
    <section aria-label={t("tlLabel")} className="glass-panel hud-frame flex w-full items-center gap-3 rounded-[18px] px-3.5 py-2">
      <button
        className="flex size-9 shrink-0 items-center justify-center rounded-full bg-[var(--sci-gradient)] text-white shadow-[var(--shadow-btn-primary)] transition-all duration-180 hover:brightness-110 active:scale-95 cursor-pointer"
        aria-label={playing ? t("tlPause") : t("tlPlay")}
        onClick={togglePlay}
      >
        {playing ? <Pause className="size-4" aria-hidden /> : <Play className="ml-0.5 size-4" aria-hidden />}
      </button>
      <div role="group" aria-label={t("tlSpeed")} className="seg hidden shrink-0 sm:inline-flex">
        {SPEEDS.map((s) => (
          <button key={s} aria-pressed={speed === s} className="num !h-6.5 !px-2 !text-[11.5px]" onClick={() => setSpeed(s)}>
            {s}×
          </button>
        ))}
      </div>
      <div className="flex w-[5.8rem] shrink-0 flex-col leading-tight" aria-live="polite">
        <span className="num font-display text-[14px] font-bold text-[var(--text-1)]">
          {sel ? `${monthShort(sel.month)} ${sel.year}` : "—"}
        </span>
        {regime && (
          <span className="font-mono text-[9.5px] font-semibold tracking-wider text-[var(--sci)] uppercase">
            {regime} · LEO
          </span>
        )}
      </div>
      <div className="telemetry-screen relative min-w-0 flex-1 px-2 pt-1 pb-0.5">
        <svg
          ref={svgRef}
          viewBox={`0 0 ${W} ${H}`}
          preserveAspectRatio="none"
          className="block h-8.5 w-full cursor-ew-resize touch-none select-none focus-visible:outline-2"
          role="slider"
          tabIndex={0}
          aria-label={t("tlScrub")}
          aria-valuemin={0}
          aria-valuemax={months.length - 1}
          aria-valuenow={Math.max(0, idx)}
          aria-valuetext={sel ? `${monthShort(sel.month)} ${sel.year}` : undefined}
          onPointerDown={(e) => {
            dragging.current = true;
            (e.target as Element).setPointerCapture?.(e.pointerId);
            setPlaying(false);
            pick(e.clientX);
          }}
          onPointerMove={(e) => dragging.current && pick(e.clientX)}
          onPointerUp={() => (dragging.current = false)}
          onKeyDown={(e) => {
            if (e.key === "ArrowRight") step(e.shiftKey ? 12 : 1);
            else if (e.key === "ArrowLeft") step(e.shiftKey ? -12 : -1);
            else if (e.key === " ") togglePlay();
            else return;
            e.preventDefault();
          }}
        >
          <defs>
            <linearGradient id="kfire-tl-area" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={pal.accent} stopOpacity="0.34" />
              <stop offset="100%" stopColor={pal.accent} stopOpacity="0.02" />
            </linearGradient>
          </defs>
          {geom.seam > 0 && (
            <line
              x1={geom.x(geom.seam)}
              x2={geom.x(geom.seam)}
              y1="0"
              y2={H}
              stroke={pal.accent}
              strokeOpacity="0.55"
              strokeDasharray="3 3"
              strokeWidth="1.2"
              vectorEffect="non-scaling-stroke"
            />
          )}
          <path
            d={geom.rawD}
            fill="none"
            stroke={pal.ui.text3}
            strokeOpacity={isDark ? 0.45 : 0.4}
            strokeWidth="1"
            vectorEffect="non-scaling-stroke"
          />
          <path d={geom.area} fill="url(#kfire-tl-area)" />
          <path d={geom.harmD} fill="none" stroke={pal.accent} strokeWidth="2.2" vectorEffect="non-scaling-stroke" />
          {sx != null && <line x1={sx} x2={sx} y1="0" y2={H} stroke={pal.accent} strokeWidth="2" vectorEffect="non-scaling-stroke" />}
        </svg>
        <div className="relative h-3.5" aria-hidden>
          {geom.years.map((g) => (
            <span
              key={g.year}
              className="num font-mono absolute top-0 -translate-x-1/2 text-[9.5px] leading-none text-[var(--text-3)]"
              style={{ left: `${(geom.x(g.i) / W) * 100}%` }}
            >
              {g.year}
            </span>
          ))}
        </div>
        {sx != null && (
          <span
            className="pointer-events-none absolute top-1 size-3 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white bg-[var(--sci)] shadow-[0_0_14px_var(--sci)]"
            style={{ left: `calc(8px + ${(sx / W) * 100}% - ${(sx / W) * 16}px)` }}
            aria-hidden
          />
        )}
      </div>
      <div className="hidden shrink-0 flex-col gap-0.5 text-[11px] text-[var(--text-2)] md:flex">
        <span className="flex items-center gap-1.5 font-semibold">
          <span className="h-[2.5px] w-3.5 rounded-full bg-[var(--sci)] shadow-[0_0_6px_var(--sci)]" aria-hidden />
          {t("tlHarm")}
        </span>
        <span className="flex items-center gap-1.5 text-[var(--text-3)]">
          <span className="h-px w-3.5 bg-[var(--text-3)] opacity-70" aria-hidden />
          {t("tlRaw")}
        </span>
      </div>
    </section>
  );
}
