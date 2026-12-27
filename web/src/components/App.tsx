"use client";

import dynamic from "next/dynamic";
import { useEffect, useState, type CSSProperties } from "react";
import { ChevronDown, ChevronRight, MessageSquareText, Search, X } from "lucide-react";
import { AssistantBar, AstroBotIcon } from "./assistant/AssistantBar";
import { CalendarPanel } from "./calendar/CalendarPanel";
import { CommandPalette } from "./hud/CommandPalette";
import { Counters } from "./hud/Counters";
import { Credits, FixtureBanner, Header } from "./hud/Chrome";
import { DataView } from "./hud/DataView";
import { GlobalRankingsView } from "./hud/GlobalRankingsView";
import { LabView } from "./hud/LabView";
import { MethodView } from "./hud/MethodView";
import { Onboarding } from "./hud/Onboarding";
import { RegionPicker } from "./hud/RegionPicker";
import { Timeline } from "./hud/Timeline";
import { USE_FIXTURE } from "@/lib/data";
import { I18nProvider, useI18n } from "@/lib/i18n";
import { StoreProvider, useStore, type AppState } from "@/lib/store";
import { ThemeProvider, useTheme } from "@/lib/theme";

const GlobeMap = dynamic(() => import("./map/GlobeMap"), { ssr: false });

const TAB_KEYS: AppState["tab"][] = ["explore", "rankings", "lab", "method", "data"];

/** Global keyboard shortcuts: Ctrl/Cmd+K search, T theme, L language, 1-5 tabs, ? help. */
function GlobalShortcuts({ onToggleSearch, onToggleHelp }: { onToggleSearch: () => void; onToggleHelp: () => void }) {
  const { toggleTheme } = useTheme();
  const { lang, setLang } = useI18n();
  const { dispatch } = useStore();

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        onToggleSearch();
        return;
      }
      const target = e.target instanceof HTMLElement ? e.target : null;
      if (target && (target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName))) return;
      if (e.metaKey || e.ctrlKey || e.altKey || e.defaultPrevented) return;
      if (e.key === "t" || e.key === "T") toggleTheme();
      else if (e.key === "l" || e.key === "L") setLang(lang === "en" ? "es" : "en");
      else if (e.key === "?") {
        e.preventDefault();
        onToggleHelp();
      } else if (e.key >= "1" && e.key <= "5") {
        dispatch({ type: "setTab", tab: TAB_KEYS[Number(e.key) - 1] });
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [toggleTheme, lang, setLang, dispatch, onToggleSearch, onToggleHelp]);
  return null;
}

/** Floating assistant: a button on the map that expands into the ask panel. */
function AssistantDock() {
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  return (
    <div
      className="pointer-events-none absolute right-4 z-20 flex flex-col items-end gap-2.5 sm:right-6"
      style={{ bottom: "calc(var(--map-bottom, 0px) + 18px)" }}
    >
      {open && (
        <div className="pointer-events-auto w-[min(28rem,calc(100vw-24px))]">
          <AssistantBar />
        </div>
      )}
      <button
        type="button"
        className={`group pointer-events-auto relative flex h-10.5 items-center gap-2 rounded-full border px-4.5 text-xs sm:text-[13px] font-semibold tracking-wide transition-all duration-200 cursor-pointer active:scale-95 ${open
          ? "hud-pill text-[var(--text-1)] hover:border-[var(--line-strong)]"
          : "border-white/30 bg-[linear-gradient(135deg,#0099ff_0%,#0b57f5_100%)] text-white shadow-[0_0_24px_var(--sci-glow),0_6px_20px_-4px_rgba(0,66,204,0.55),inset_0_1px_0_rgba(255,255,255,0.35)] hover:border-white/50 hover:shadow-[0_0_32px_var(--sci-glow),0_8px_24px_-4px_rgba(0,82,245,0.65)]"
          }`}
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
      >
        {!open && (
          <span className="absolute -top-[4.15rem] right-1 flex cursor-pointer items-center justify-center sm:-top-[5.15rem] sm:right-1.5 lg:-top-[5.65rem] lg:right-2">
            <AstroBotIcon className="size-16 drop-shadow-[0_6px_16px_var(--sci-glow)] transition-transform duration-300 group-hover:-translate-y-1 sm:size-20 lg:size-22" />
            <span className="absolute right-1.5 bottom-1.5 size-2.5 rounded-full border border-[var(--ink-0)] bg-[#00e5ff] shadow-[0_0_8px_#00e5ff] sm:right-2 sm:bottom-2 sm:size-3" />
          </span>
        )}
        {open ? (
          <>
            <X className="size-4 text-[var(--sci)] transition-transform duration-200 group-hover:rotate-90" aria-hidden />
            <span>{t("close")}</span>
          </>
        ) : (
          <>
            <MessageSquareText className="size-4 text-white drop-shadow-[0_0_6px_rgba(255,255,255,0.45)]" aria-hidden />
            <span className="drop-shadow-sm">{t("askShort")}</span>
            <ChevronRight className="size-3.5 text-white/90 transition-transform duration-200 group-hover:translate-x-0.5" aria-hidden />
          </>
        )}
      </button>
    </div>
  );
}

function Shell() {
  const { state } = useStore();
  const { lang, t } = useI18n();
  const [placesOpen, setPlacesOpen] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);
  const region = state.view === "region" && state.tab === "explore";
  const analysis = state.tab !== "explore" || state.view === "region";
  const vars = { "--map-bottom": region ? "var(--tl-h)" : "0px" } as CSSProperties;

  return (
    <div lang={lang} className="flex min-h-dvh w-full flex-col bg-[var(--ink-0)] text-[var(--text-1)] xl:h-dvh xl:overflow-hidden">
      <GlobalShortcuts
        onToggleSearch={() => {
          setHelpOpen(false);
          setPaletteOpen((v) => !v);
        }}
        onToggleHelp={() => {
          setPaletteOpen(false);
          setHelpOpen((v) => !v);
        }}
      />
      <CommandPalette
        open={paletteOpen}
        onClose={() => setPaletteOpen(false)}
        helpOpen={helpOpen}
        onCloseHelp={() => setHelpOpen(false)}
      />
      <FixtureBanner />
      <div className={`pointer-events-none absolute inset-x-0 z-30 ${USE_FIXTURE ? "top-7" : "top-0"}`}>
        <Header
          onOpenSearch={() => {
            setHelpOpen(false);
            setPaletteOpen(true);
          }}
          onOpenHelp={() => {
            setPaletteOpen(false);
            setHelpOpen(true);
          }}
        />
      </div>

      <div className="flex flex-1 flex-col xl:min-h-0 xl:flex-row">
        {/* ---------- Map column: always visible ---------- */}
        <section
          style={vars}
          className="relative h-[80vh] min-h-[32rem] shrink-0 overflow-hidden [--tl-h:0px] md:h-[85vh] md:[--tl-h:84px] lg:h-[90vh] xl:h-auto xl:min-h-0 xl:flex-1"
        >
          <GlobeMap />

          {/* Desktop: compact place card over the map. */}
          <div className="absolute top-[4.75rem] left-5 z-10 hidden max-h-[calc(100%-5.25rem-var(--map-bottom))] w-[18.5rem] overflow-y-auto rounded-[18px] xl:block">
            <RegionPicker collapsible />
          </div>

          {/* Home: welcome card over the map (desktop). */}
          {state.view === "globe" && state.tab === "explore" && (
            <div className="pointer-events-none absolute inset-x-0 bottom-14 z-10 hidden justify-center px-4 xl:flex">
              <Onboarding />
            </div>
          )}

          {region && (
            <div className="absolute inset-x-2.5 bottom-2.5 z-10 hidden md:block">
              <Timeline />
            </div>
          )}

          <AssistantDock />

          {!analysis && (
            <div className="pointer-events-none absolute inset-x-4 bottom-3.5 z-10 hidden justify-center xl:flex">
              <Credits />
            </div>
          )}
        </section>

        {/* ---------- Below the map (phones / tablets) ---------- */}
        <div className="flex flex-col gap-3 px-3 pt-3 xl:hidden">
          <button
            className="glass-panel flex h-11 items-center gap-2.5 rounded-2xl px-4 text-left text-xs font-medium text-[var(--text-1)] transition hover:border-[var(--line-strong)]"
            aria-expanded={placesOpen}
            onClick={() => setPlacesOpen((v) => !v)}
          >
            <Search className="size-3.5 text-[var(--sci)]" aria-hidden />
            <span className="flex-1 font-semibold text-[var(--text-1)]">{t("findPlace")}</span>
            <ChevronDown className={`size-4 text-[var(--text-3)] transition-transform duration-200 ${placesOpen ? "rotate-180 text-[var(--sci)]" : ""}`} aria-hidden />
          </button>
          {placesOpen && <RegionPicker />}
          {region && (
            <div className="md:hidden">
              <Timeline />
            </div>
          )}
          {state.view === "globe" && state.tab === "explore" && (
            <div className="flex justify-center">
              <Onboarding />
            </div>
          )}
        </div>

        {/* ---------- Analysis column ---------- */}
        {analysis && (
          <aside
            aria-label={t("analysis")}
            className="space-grid-bg flex flex-col gap-3 px-3 pt-3 pb-4 transition-colors duration-200 xl:w-[44%] xl:max-w-[900px] xl:min-w-[540px] xl:shrink-0 xl:overflow-y-auto xl:border-l xl:border-[var(--line)] xl:bg-[var(--surface-aside)] xl:px-4 xl:pt-[4.75rem] xl:backdrop-blur-2xl shadow-[-16px_0_40px_rgba(0,12,42,0.34)]"
          >
            {state.tab === "rankings" ? (
              <GlobalRankingsView />
            ) : state.tab === "method" ? (
              <MethodView />
            ) : state.tab === "lab" ? (
              <LabView />
            ) : state.tab === "data" ? (
              <DataView />
            ) : (
              <>
                <CalendarPanel key={state.regionId} />
                <Counters />
              </>
            )}
            <div className="hidden pt-1 xl:block">
              <Credits />
            </div>
          </aside>
        )}

        <div className="flex justify-center px-3 pt-1 pb-4 xl:hidden">
          <Credits />
        </div>
      </div>
    </div>
  );
}

export default function App() {
  return (
    <ThemeProvider>
      <I18nProvider>
        <StoreProvider>
          <Shell />
        </StoreProvider>
      </I18nProvider>
    </ThemeProvider>
  );
}
