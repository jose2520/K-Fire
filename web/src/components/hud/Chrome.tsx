"use client";

import Image from "next/image";
import Link from "next/link";
import { BookOpen, CircleHelp, Compass, Database, FlaskConical, Home, Keyboard, Moon, Search, Sun, Trophy } from "lucide-react";
import { USE_FIXTURE } from "@/lib/data";
import { useI18n } from "@/lib/i18n";
import { useStore } from "@/lib/store";
import { useTheme } from "@/lib/theme";

export function FixtureBanner() {
  const { t } = useI18n();
  if (!USE_FIXTURE) return null;
  return (
    <div
      role="alert"
      className="pointer-events-auto fixed inset-x-0 top-0 z-[60] flex h-7 items-center justify-center gap-2 bg-[#a3271a] px-3 text-center text-xs text-white"
    >
      <span className="font-semibold tracking-wide">{t("simulated")}</span>
      <span className="hidden opacity-80 sm:inline">{t("simulatedHint")}</span>
    </div>
  );
}

function Mark() {
  return (
    <div className="relative flex items-center justify-center">
      <span
        aria-hidden
        className="pointer-events-none absolute inset-[-2px] rounded-full border border-[var(--sci)]/35 opacity-75 transition-opacity group-hover:opacity-100"
      />
      <Image
        src="/logok-fire.png"
        alt="K-Fire"
        width={40}
        height={40}
        className="size-8.5 sm:size-9 shrink-0 object-contain drop-shadow-[0_0_14px_var(--sci-glow)] transition-transform duration-300 group-hover:scale-105"
        priority
      />
    </div>
  );
}

const TAB_ICONS = {
  explore: Compass,
  rankings: Trophy,
  lab: FlaskConical,
  method: BookOpen,
  data: Database,
} as const;

const TAB_LABELS = {
  explore: "explore",
  rankings: "rankingsTab",
  lab: "lab",
  method: "method",
  data: "dataTab",
} as const;

export function Header({ onOpenSearch, onOpenHelp }: { onOpenSearch?: () => void; onOpenHelp?: () => void }) {
  const { t, lang, setLang } = useI18n();
  const { state, dispatch } = useStore();
  const { theme, setTheme } = useTheme();

  return (
    <header className="pointer-events-none sticky top-0 z-50 flex min-h-16 w-full flex-wrap items-center justify-between gap-2 bg-transparent px-3 py-2.5 sm:flex-nowrap sm:px-5 lg:px-6">
      {/* 1. Left Orbital Brand Dock */}
      <div className="orbital-dock pointer-events-auto flex min-w-0 items-center gap-2.5 rounded-full py-1.5 pr-4 pl-2">
        <Link
          href="/"
          title={t("home")}
          className="group flex items-center gap-2.5 transition-transform duration-200 hover:scale-[1.015]"
        >
          <Mark />
          <div className="flex flex-col leading-none">
            <span
              aria-label={t("projectName")}
              className="font-display text-base sm:text-[17px] font-bold tracking-tight text-[var(--text-1)] whitespace-nowrap"
            >
              <span className="text-[var(--sci)] drop-shadow-[0_0_12px_var(--sci-glow)]">K</span>
              <span className="text-[#ff6b2b]">-</span>
              <span>Fire</span>
            </span>
            <span className="hidden font-mono text-[9px] tracking-[0.14em] text-[var(--sci)]/85 uppercase sm:inline">
              LEO · 2000–2026
            </span>
          </div>
        </Link>

        <div className="hidden items-center gap-2 border-l border-[var(--line)] pl-3 2xl:flex">
          <span className="neon-dot shrink-0" aria-hidden="true" />
          <span className="truncate text-[12px] font-medium tracking-wide text-[var(--text-2)]">
            {t("tagline")}
          </span>
        </div>
      </div>

      {/* 2. Center Mission-Control Navigation Rail */}
      <div
        role="tablist"
        aria-label={t("viewLabel")}
        className="orbital-dock pointer-events-auto flex items-center gap-0.5 rounded-full p-1"
      >
        {(["explore", "rankings", "lab", "method", "data"] as const).map((k) => {
          const active = state.tab === k;
          const Icon = TAB_ICONS[k];
          const label = t(TAB_LABELS[k]);
          return (
            <button
              key={k}
              role="tab"
              aria-selected={active}
              title={label}
              onClick={() => dispatch({ type: "setTab", tab: k })}
              className={`flex h-8 sm:h-8.5 items-center gap-1.5 rounded-full px-2.5 sm:px-3.5 text-xs sm:text-[12.5px] transition-all duration-200 active:scale-95 whitespace-nowrap cursor-pointer ${
                active
                  ? "bg-[var(--sci-gradient)] font-bold text-white shadow-[var(--shadow-btn-primary)]"
                  : "font-medium text-[var(--text-2)] hover:bg-[var(--surface-hover)] hover:text-[var(--text-1)]"
              }`}
            >
              <Icon className={`size-3.5 shrink-0 ${active ? "text-white" : "text-[var(--sci)] opacity-85"}`} aria-hidden="true" />
              <span className="hidden lg:inline">{label}</span>
              <span className="lg:hidden">{k === "lab" ? "Lab" : k === "rankings" ? "Top" : label}</span>
            </button>
          );
        })}
      </div>

      {/* 3. Right Unified Spacecraft Utility Dock */}
      <div className="orbital-dock pointer-events-auto flex shrink-0 items-center gap-1 rounded-full p-1 text-xs font-medium">
        <Link
          href="/"
          title={t("home")}
          aria-label={t("home")}
          className="flex size-8 items-center justify-center rounded-full text-[var(--text-2)] transition hover:bg-[var(--surface-hover)] hover:text-[var(--sci)] active:scale-95"
        >
          <Home className="size-3.5" aria-hidden="true" />
        </Link>

        {!state.guide && state.view === "globe" && state.tab === "explore" && (
          <button
            type="button"
            title={t("obReopen")}
            aria-label={t("obReopen")}
            onClick={() => dispatch({ type: "setGuide", open: true })}
            className="flex size-8 items-center justify-center rounded-full text-[var(--text-2)] transition hover:bg-[var(--surface-hover)] hover:text-[var(--sci)] active:scale-95 cursor-pointer"
          >
            <CircleHelp className="size-3.5" aria-hidden="true" />
          </button>
        )}

        {onOpenSearch && (
          <button
            type="button"
            onClick={onOpenSearch}
            title={`${t("quickSearch")} (Ctrl+K)`}
            aria-label={t("quickSearch")}
            className="flex h-8 items-center gap-1.5 rounded-full border border-[var(--line)] bg-[var(--ink-2)] px-2.5 text-[11.5px] font-semibold text-[var(--text-2)] transition hover:border-[var(--line-strong)] hover:text-[var(--text-1)] active:scale-95 cursor-pointer"
          >
            <Search className="size-3 text-[var(--sci)]" aria-hidden="true" />
            <kbd className="hidden font-mono text-[10px] text-[var(--sci)] sm:inline">⌘K</kbd>
          </button>
        )}

        <span className="mx-0.5 h-4 w-px bg-[var(--line)]" aria-hidden="true" />

        {/* Theme Switcher */}
        <div role="group" aria-label={t("theme")} className="flex items-center gap-0.5">
          <button
            type="button"
            aria-pressed={theme === "light"}
            aria-label={t("switchToLight")}
            title={`${t("themeLight")} (T)`}
            onClick={() => setTheme("light")}
            className={`flex size-7.5 items-center justify-center rounded-full transition-all duration-200 active:scale-95 cursor-pointer ${
              theme === "light"
                ? "bg-[var(--sci-gradient)] text-white shadow-[var(--shadow-btn-primary)]"
                : "text-[var(--text-3)] hover:bg-[var(--surface-hover)] hover:text-[var(--text-1)]"
            }`}
          >
            <Sun className="size-3.5" aria-hidden="true" />
          </button>
          <button
            type="button"
            aria-pressed={theme === "dark"}
            aria-label={t("switchToDark")}
            title={`${t("themeDark")} (T)`}
            onClick={() => setTheme("dark")}
            className={`flex size-7.5 items-center justify-center rounded-full transition-all duration-200 active:scale-95 cursor-pointer ${
              theme === "dark"
                ? "bg-[var(--sci-gradient)] text-white shadow-[var(--shadow-btn-primary)]"
                : "text-[var(--text-3)] hover:bg-[var(--surface-hover)] hover:text-[var(--text-1)]"
            }`}
          >
            <Moon className="size-3.5" aria-hidden="true" />
          </button>
        </div>

        <span className="mx-0.5 h-4 w-px bg-[var(--line)]" aria-hidden="true" />

        {/* Language Switch */}
        <div role="group" aria-label={t("language")} translate="no" className="notranslate flex items-center gap-0.5">
          {(["en", "es"] as const).map((l) => {
            const active = lang === l;
            return (
              <button
                key={l}
                type="button"
                aria-pressed={active}
                onClick={() => setLang(l)}
                className={`flex h-7.5 items-center justify-center rounded-full px-2 text-[11px] tracking-wide transition-all duration-200 active:scale-95 cursor-pointer ${
                  active
                    ? "bg-[var(--sci-gradient)] font-bold text-white shadow-[var(--shadow-btn-primary)]"
                    : "font-medium text-[var(--text-2)] hover:bg-[var(--surface-hover)] hover:text-[var(--text-1)]"
                }`}
              >
                {l.toUpperCase()}
              </button>
            );
          })}
        </div>

        {onOpenHelp && (
          <button
            type="button"
            onClick={onOpenHelp}
            title={`${t("shortcutsTitle")} (?)`}
            aria-label={t("shortcutsTitle")}
            className="hidden size-7.5 items-center justify-center rounded-full text-[var(--text-3)] transition hover:bg-[var(--surface-hover)] hover:text-[var(--sci)] sm:flex cursor-pointer"
          >
            <Keyboard className="size-3.5" aria-hidden="true" />
          </button>
        )}
      </div>
    </header>
  );
}

export function Credits() {
  const { t } = useI18n();
  const [fireLabel, fireSource] = t("creditsFire").split(": ");
  return (
    <div className="glass-pill pointer-events-auto inline-flex max-w-full items-center gap-2 rounded-full px-3.5 py-1.5 text-center text-[10.5px] leading-snug text-[var(--text-2)]">
      <Database className="size-3 shrink-0 text-[var(--sci)] drop-shadow-[0_0_6px_var(--sci-glow)]" aria-hidden="true" />
      <p className="truncate sm:whitespace-normal">
        {fireSource ? (
          <>
            <strong className="font-semibold text-[var(--text-1)]">{fireLabel}:</strong>{" "}
            <span className="font-semibold text-[var(--sci)]">{fireSource}</span>
          </>
        ) : (
          <strong className="font-semibold text-[var(--text-1)]">{t("creditsFire")}</strong>
        )}
        <span className="mx-1.5 text-[var(--sci)] opacity-50">·</span>
        <span>
          {t("creditsS2")} ({t("creditsS2Note")})
        </span>
        <span className="mx-1.5 text-[var(--sci)] opacity-50">·</span>
        <span className="text-[var(--text-3)]">{t("creditsOfm")}</span>
      </p>
    </div>
  );
}
