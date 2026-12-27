"use client";

import { useEffect, useMemo, useState } from "react";
import { BookOpen, Command, Compass, Database, FlaskConical, Globe2, Keyboard, Moon, Search, Sun, Trophy, X } from "lucide-react";
import { countryFlag, countryLabel } from "@/lib/global";
import { useI18n } from "@/lib/i18n";
import { useStore } from "@/lib/store";
import { useTheme } from "@/lib/theme";
import type { Region } from "@/lib/types";

const fold = (s: string) => s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");

/**
 * Global Command Palette (Ctrl/Cmd+K) + Keyboard Shortcuts Help (?) for instant navigation across
 * Colombia HD regions, ~4,300+ global places, tabs, theme, and language.
 */
export function CommandPalette({
  open,
  onClose,
  helpOpen,
  onCloseHelp,
}: {
  open: boolean;
  onClose: () => void;
  helpOpen: boolean;
  onCloseHelp: () => void;
}) {
  const { dispatch, regions } = useStore();
  const { t, lang, setLang } = useI18n();
  const { theme, toggleTheme } = useTheme();
  const [q, setQ] = useState("");
  const list = useMemo(() => (regions?.status === "ok" ? regions.data : []), [regions]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        onClose();
        onCloseHelp();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose, onCloseHelp]);

  const results = useMemo(() => {
    const term = fold(q.trim());
    if (!term) {
      // Featured starter places when empty: Colombia national + Vichada + SNSM + top global countries
      const featured = ["CO", "CO-VID", "DEMO-SNSM", "BRA", "ARG", "USA", "IDN", "AUS", "ESP", "WORLD"];
      return featured.map((id) => list.find((r) => r.id === id)).filter((x): x is Region => Boolean(x));
    }
    const scored: { r: Region; s: number }[] = [];
    for (const r of list) {
      const nf = fold(r.name);
      const cf = fold(countryLabel(r.country, lang, r.country_name));
      const idf = fold(r.id);
      let s = 0;
      if (nf === term || idf === term) s = 100;
      else if (nf.startsWith(term)) s = 80;
      else if (cf === term && (r.kind === "country" || r.id === r.country)) s = 92;
      else if (cf.startsWith(term) && (r.kind === "country" || r.id === r.country)) s = 72;
      else if (nf.includes(term)) s = 50;
      else if (cf.includes(term)) s = 30;
      else continue;
      if (r.origin !== "global") s += 15;
      if (r.kind === "country" || r.id === r.country) s += 8;
      scored.push({ r, s });
    }
    return scored
      .sort((a, b) => b.s - a.s || a.r.name.localeCompare(b.r.name, lang))
      .slice(0, 12)
      .map((x) => x.r);
  }, [list, q, lang]);

  const pickRegion = (id: string) => {
    dispatch({ type: "selectRegion", regionId: id });
    setQ("");
    onClose();
  };

  if (helpOpen) {
    const shortcuts =
      lang === "es"
        ? [
            ["Ctrl / ⌘ + K", "Abrir búsqueda rápida global"],
            ["T", "Cambiar tema (Oscuro neón / Claro eléctrico)"],
            ["L", "Cambiar idioma (EN / ES)"],
            ["1 – 5", "Cambiar pestaña (Explorar, Rankings, Lab, Método, Datos)"],
            ["?", "Mostrar u ocultar esta ventana de atajos"],
            ["Esc", "Cerrar ventanas o paneles emergentes"],
          ]
        : [
            ["Ctrl / ⌘ + K", "Open global quick search palette"],
            ["T", "Toggle theme (Neon Dark / Electric Light)"],
            ["L", "Switch language (EN / ES)"],
            ["1 – 5", "Switch tabs (Explore, Rankings, Lab, Method, Data)"],
            ["?", "Show or hide this shortcuts window"],
            ["Esc", "Close active modals or popovers"],
          ];
    return (
      <div className="fixed inset-0 z-[80] flex items-center justify-center bg-[var(--backdrop-overlay)] p-4 backdrop-blur-sm" onClick={onCloseHelp}>
        <div
          role="dialog"
          aria-modal="true"
          aria-label={t("shortcutsTitle")}
          className="glass-panel panel-solid hud-frame w-full max-w-md rounded-[20px] p-5"
          onClick={(e) => e.stopPropagation()}
        >
          <div className="mb-3 flex items-center justify-between border-b border-[var(--line)] pb-2.5">
            <h2 className="font-display flex items-center gap-2 text-base font-bold text-[var(--text-1)]">
              <Keyboard className="size-4 text-[var(--sci)]" aria-hidden />
              {t("shortcutsTitle")}
            </h2>
            <button className="btn btn-quiet btn-icon !size-7" aria-label={t("close")} onClick={onCloseHelp}>
              <X className="size-4" />
            </button>
          </div>
          <ul className="flex flex-col gap-2 text-xs">
            {shortcuts.map(([k, desc]) => (
              <li key={k} className="flex items-center justify-between gap-3 py-1">
                <span className="text-[var(--text-2)]">{desc}</span>
                <kbd className="shrink-0 rounded-lg border border-[var(--line-strong)] bg-[var(--ink-2)] px-2 py-0.5 font-mono text-[11px] font-semibold text-[var(--sci)]">
                  {k}
                </kbd>
              </li>
            ))}
          </ul>
        </div>
      </div>
    );
  }

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-[80] flex items-start justify-center bg-[var(--backdrop-overlay)] px-4 pt-[10vh] backdrop-blur-sm" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label={t("quickSearch")}
        className="glass-panel panel-solid hud-frame flex max-h-[75dvh] w-full max-w-xl flex-col overflow-hidden rounded-[20px]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-2.5 border-b border-[var(--line)] px-4 py-3">
          <Search className="size-4 shrink-0 text-[var(--sci)]" aria-hidden />
          <input
            autoFocus
            type="search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && results[0]) {
                e.preventDefault();
                pickRegion(results[0].id);
              }
            }}
            placeholder={t("searchPlace")}
            className="w-full border-none bg-transparent text-sm text-[var(--text-1)] placeholder:text-[var(--text-3)] focus:outline-none"
          />
          <kbd className="hidden rounded border border-[var(--line)] px-1.5 py-0.5 font-mono text-[10px] text-[var(--text-3)] sm:inline">ESC</kbd>
          <button className="btn btn-quiet btn-icon !size-7" aria-label={t("close")} onClick={onClose}>
            <X className="size-4" />
          </button>
        </div>

        <div className="overflow-y-auto p-3">
          {/* Quick Actions */}
          <div className="mb-3 flex flex-wrap gap-1.5">
            {(
              [
                ["explore", Compass, t("explore")],
                ["rankings", Trophy, t("rankingsTab")],
                ["lab", FlaskConical, t("lab")],
                ["method", BookOpen, t("method")],
                ["data", Database, t("dataTab")],
              ] as const
            ).map(([tabId, Icon, label]) => (
              <button
                key={tabId}
                type="button"
                onClick={() => {
                  dispatch({ type: "setTab", tab: tabId });
                  onClose();
                }}
                className="btn btn-quiet !h-7.5 !px-2.5 !text-[11.5px]"
              >
                <Icon className="size-3.5 text-[var(--sci)]" aria-hidden />
                {label}
              </button>
            ))}
            <button
              type="button"
              onClick={() => {
                toggleTheme();
                onClose();
              }}
              className="btn btn-quiet !h-7.5 !px-2.5 !text-[11.5px]"
            >
              {theme === "dark" ? <Sun className="size-3.5 text-[var(--sci)]" /> : <Moon className="size-3.5 text-[var(--sci)]" />}
              {theme === "dark" ? t("themeLight") : t("themeDark")}
            </button>
            <button
              type="button"
              onClick={() => {
                setLang(lang === "en" ? "es" : "en");
                onClose();
              }}
              className="btn btn-quiet !h-7.5 !px-2.5 !text-[11.5px]"
            >
              <Command className="size-3.5 text-[var(--sci)]" aria-hidden />
              {lang === "en" ? "Español" : "English"}
            </button>
          </div>

          <p className="t-kicker mb-1.5 flex items-center gap-1.5 px-1">
            <Globe2 className="size-3 text-[var(--sci)]" aria-hidden />
            {q.trim() ? t("searchResults") : lang === "es" ? "Lugares destacados (Colombia HD + Mundo)" : "Featured places (Colombia HD + World)"}
          </p>

          <ul className="flex flex-col gap-0.5">
            {results.length === 0 ? (
              <li className="px-3 py-4 text-center text-xs text-[var(--text-3)] italic">{t("noMatches")}</li>
            ) : (
              results.map((r) => (
                <li key={r.id}>
                  <button
                    type="button"
                    onClick={() => pickRegion(r.id)}
                    className="flex h-9 w-full items-center justify-between gap-2 rounded-xl px-2.5 text-left text-xs transition hover:bg-[var(--surface-hover)] cursor-pointer"
                  >
                    <span className="flex min-w-0 items-center gap-2 font-medium text-[var(--text-1)]">
                      <span>{countryFlag(r.country)}</span>
                      <span className="truncate">{r.name}</span>
                      <span className="font-mono text-[10.5px] text-[var(--text-3)]">{r.id}</span>
                    </span>
                    <span className="shrink-0 text-[10.5px] text-[var(--text-3)]">
                      {r.origin !== "global" ? (
                        <span className="rounded bg-[var(--sci-soft)] px-1.5 py-0.5 font-mono text-[10px] font-bold text-[var(--sci)]">
                          CO · HD
                        </span>
                      ) : (
                        countryLabel(r.country, lang, r.country_name)
                      )}
                    </span>
                  </button>
                </li>
              ))
            )}
          </ul>
        </div>
      </div>
    </div>
  );
}
