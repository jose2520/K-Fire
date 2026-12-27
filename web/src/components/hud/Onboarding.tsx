"use client";

import { useEffect } from "react";
import { ArrowRight, Orbit, Sparkles, X } from "lucide-react";
import { DEMOS } from "./RegionPicker";
import { useI18n, type DictKey } from "@/lib/i18n";
import { FIRE } from "@/lib/palette";
import { useStore } from "@/lib/store";
import type { Action } from "@/lib/store";
import type { Region } from "@/lib/types";

const KEY = "hotspots.guide.dismissed";

function readDismissed(): boolean {
  try {
    return window.localStorage.getItem(KEY) === "1";
  } catch {
    return false;
  }
}
function writeDismissed() {
  try {
    window.localStorage.setItem(KEY, "1");
  } catch {
    /* storage blocked: the card simply returns next visit */
  }
}

interface Story {
  title: DictKey;
  sub: DictKey;
  demo: number;
  then: (r: Region) => Action[];
}

const STORIES: Story[] = [
  { title: "obStory1", sub: "obStory1Sub", demo: 0, then: () => [{ type: "setMode", mode: "harmonized" }, { type: "setMetric", metric: "activity" }] },
  { title: "obStory2", sub: "obStory2Sub", demo: 1, then: () => [{ type: "setMode", mode: "raw" }, { type: "setMetric", metric: "activity" }] },
  { title: "obStory3", sub: "obStory3Sub", demo: 2, then: () => [{ type: "setMetric", metric: "anomaly" }, { type: "selectMonth", year: 2016, month: 2 }] },
];

/** Tiny 3x2 pixel glyph per story, in the data ramp. */
function Glyph({ i }: { i: number }) {
  const sets = [
    [FIRE[1], FIRE[4], FIRE[6], FIRE[2], FIRE[7], FIRE[5]],
    [FIRE[2], FIRE[5], FIRE[1], FIRE[6], FIRE[3], FIRE[2]],
    [FIRE[3], FIRE[1], FIRE[5], FIRE[4], FIRE[2], FIRE[1]],
  ][i];
  return (
    <svg width="24" height="16" viewBox="0 0 26 18" aria-hidden className="shrink-0 drop-shadow-[0_2px_6px_rgba(0,0,0,0.3)]">
      {sets.map((c, k) => (
        <rect key={k} x={(k % 3) * 9} y={Math.floor(k / 3) * 9} width="8" height="8" rx="1.5" fill={c} />
      ))}
    </svg>
  );
}

export function Onboarding() {
  const { state, dispatch, regions } = useStore();
  const { t } = useI18n();
  useEffect(() => {
    if (readDismissed()) dispatch({ type: "setGuide", open: false });
  }, [dispatch]);

  if (!state.guide || state.view !== "globe" || state.tab !== "explore") return null;
  const list = regions?.status === "ok" ? regions.data : [];

  const dismiss = () => {
    writeDismissed();
    dispatch({ type: "setGuide", open: false });
  };
  const open = (s: Story) => {
    const d = DEMOS[s.demo];
    const r = d?.find(list);
    if (!r) return;
    dispatch({ type: "selectRegion", regionId: r.id, year: d.year, month: d.month });
    for (const a of s.then(r)) dispatch(a);
  };

  return (
    <section
      aria-labelledby="guide-title"
      className="glass-panel hud-frame rise pointer-events-auto w-full max-w-[33.5rem] overflow-hidden rounded-[20px]"
    >
      <div className="flex items-start justify-between gap-3 px-4.5 pt-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <Orbit className="size-3.5 text-[var(--sci)]" aria-hidden />
            <span className="t-kicker">{t("obKicker")}</span>
          </div>
          <h2 id="guide-title" className="font-display text-[17.5px] leading-snug font-bold tracking-tight text-balance text-[var(--text-1)]">
            {t("obTitle")}
          </h2>
        </div>
        <button
          className="btn btn-quiet btn-icon -mt-1 -mr-1.5 !size-7.5 shrink-0 text-[var(--text-3)] hover:text-[var(--text-1)]"
          aria-label={t("obDismiss")}
          onClick={dismiss}
        >
          <X className="size-3.5" aria-hidden />
        </button>
      </div>

      <ol className="mt-2.5 flex flex-col gap-2 px-4.5 text-[12.5px] leading-snug text-[var(--text-2)]">
        {(["obStep1", "obStep2", "obStep3"] as const).map((k, i) => (
          <li key={k} className="grid grid-cols-[1.5rem_1fr] items-baseline gap-2">
            <span className="num font-mono flex h-5 w-6 items-center justify-center rounded border border-[var(--line-strong)] bg-[var(--sci-soft)] text-[10px] font-bold text-[var(--sci)]">
              0{i + 1}
            </span>
            <span>{t(k)}</span>
          </li>
        ))}
      </ol>

      <div className="mt-3.5 border-t border-[var(--line)] bg-[var(--surface-sub)] px-3.5 py-2.5">
        <h3 className="t-kicker mb-1.5 flex items-center gap-1.5 px-1">
          <Sparkles className="size-3 text-[var(--sci)]" aria-hidden />
          {t("obStart")}
        </h3>
        <ul className="flex flex-col gap-1">
          {STORIES.map((s, i) => {
            const available = !!DEMOS[s.demo]?.find(list);
            return (
              <li key={s.title}>
                <button
                  className="group flex w-full items-center gap-2.5 rounded-xl border border-transparent bg-[var(--ink-2)]/45 px-2.5 py-1.5 text-left transition-all duration-180 hover:border-[var(--line-strong)] hover:bg-[var(--surface-hover)] hover:shadow-[0_0_18px_var(--sci-soft)] disabled:cursor-not-allowed disabled:opacity-45 cursor-pointer"
                  disabled={!available}
                  onClick={() => open(s)}
                >
                  <Glyph i={i} />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[12.5px] font-semibold text-[var(--text-1)]">{t(s.title)}</span>
                    <span className="block text-[11px] text-[var(--text-3)]">{t(s.sub)}</span>
                  </span>
                  <ArrowRight
                    className="size-3.5 shrink-0 text-[var(--sci)] opacity-65 transition-all duration-180 group-hover:translate-x-1 group-hover:opacity-100"
                    aria-hidden
                  />
                </button>
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}
