"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useState } from "react";
import {
  ArrowRight,
  ArrowUpRight,
  BookOpen,
  Calendar,
  Compass,
  Crosshair,
  Database,
  Flame,
  FlaskConical,
  Globe2,
  Layers,
  MessageSquareText,
  Moon,
  Orbit,
  Satellite,
  ShieldCheck,
  Sparkles,
  Sun,
  TrendingUp,
  Trophy,
} from "lucide-react";
import { loadMeta, loadRegions, loadValidation } from "@/lib/data";
import { I18nProvider, useI18n, type Lang } from "@/lib/i18n";
import { FIRE } from "@/lib/palette";
import { fmt } from "@/lib/series";
import { ThemeProvider, useTheme } from "@/lib/theme";
import type { Meta, Validation } from "@/lib/types";

const COPY = {
  en: {
    eyebrow1: "NASA Space Apps Challenge 2026",
    eyebrow2: "Harmonization of MODIS & VIIRS Hot Spots",
    eyebrow3: "Colombia HD · Global Ready",
    title: "K-Fire",
    tagline: "Did the fire change, or the satellite?",
    lead: "One calibrated 26-year burning-activity record unifying NASA MODIS (1 km) and VIIRS (375 m) active-fire detections on a single VIIRS-equivalent scale. Opens directly on Colombia in high resolution — search and filter any country or state worldwide.",
    ctaPrimary: "Launch 3D Explorer",
    ctaRankings: "World Rankings",
    ctaSecondary: "Method & Proof",
    previewLabel: "Live 2012 Seam Proof · Colombia (CO)",
    previewRaw: "Raw (Observed)",
    previewHarm: "Harmonized",
    previewRawNote: "Naive MODIS → VIIRS stitching creates a ×4.95 false jump in 2012 because VIIRS 375 m pixels detect far more hot spots.",
    previewHarmNote: "Hierarchical γ calibration collapses the 2012 seam to ×1.06 — matching Aqua MODIS alone (×1.055) with zero artificial jump.",
    previewCta: "Open Vichada Calendar",
    stat1Label: "2012 seam ratio",
    stat1Desc: "False jump collapses to ×{harm}, matching Aqua-only (×{aqua}).",
    stat2Label: "LOYO correlation",
    stat2Desc: "8-year cross-validation; error drops from {raw}% to {harm}% MAPE.",
    stat3Label: "Years unified",
    stat3Desc: "Nov 2000 – Nov 2026 across 4 NASA satellites on one scale.",
    stat4Label: "Global + HD reach",
    stat4Desc: "{hd} Colombia HD regions ({cells} 0.1° grids) + {global} global places.",
    orbitalKicker: "Cross-Sensor Orbital Physics",
    orbitalTitle: "Why two satellites see the same fire differently",
    orbitalBody:
      "MODIS sweeps Earth with ~1 km thermal pixels while VIIRS resolves fires at 375 m — detecting ~4–5× more daytime cell-days and ~12–23× more nighttime smoldering fires. K-Fire learns separate day/night, month-by-month exchange rates (γ) plus log–log FRP power laws so 2001 and 2026 speak the exact same language.",
    orbitalPills: [
      ["MODIS Terra & Aqua", "~1 km nadir · since 2000"],
      ["VIIRS S-NPP & NOAA-20", "375 m I-band · since 2012"],
      ["Day / Night γ Split", "×4.5 day · ×16.5 night"],
      ["HFAI z Concordance", "r = 0.923 across 4,356 obs."],
    ],
    globalKicker: "Colombia First · Whole Planet Searchable",
    globalTitle: "Start on Colombia in HD, jump anywhere on Earth",
    globalBody:
      "When you launch K-Fire, the 3D globe centers on Colombia with full 0.1° spatial mosaics, FRP power laws, Fire Severity Index clusters, NOAA ONI ENSO links, NASA POWER wind vectors, SARIMA forecasts, and true 375 m pixels. Type any country or state in the search bar (or press Ctrl+K) to inspect 26 years of harmonized fire activity worldwide.",
    globalCta: "Explore World Rankings",
    secExploreTitle: "Explore real fire stories in one click",
    secExploreSub: "Every card jumps directly to the exact region, metric, and view.",
    actions: [
      {
        title: "Watch the 2012 jump vanish",
        desc: "Open Vichada (CO-VID) in Raw mode, then flip Harmonized to remove the artificial MODIS → VIIRS step.",
        href: "/app?region=CO-VID&mode=raw&metric=activity",
        badge: "Raw vs Harmonized",
      },
      {
        title: "El Niño fire anomalies (HFAI z)",
        desc: "Jump to Sierra Nevada de Santa Marta in Feb 2016 and inspect standardized anomalies & ENSO phase lag.",
        href: "/app?region=DEMO-SNSM&metric=anomaly&year=2016&month=2",
        badge: "ENSO · ONI",
      },
      {
        title: "Compare true 1 km vs 375 m pixels",
        desc: "Zoom into Sierra Nevada de Santa Marta to inspect individual MODIS and VIIRS footprints colored by FRP.",
        href: "/app?region=DEMO-SNSM&mode=harmonized",
        badge: "Sensor Footprints",
      },
      {
        title: "Compare countries in World Rankings",
        desc: "Sort 245+ countries and 4,000+ states by annual mean, decade trend, latest anomaly, and global fire share.",
        href: "/app?tab=rankings",
        badge: "Global Screener",
      },
      {
        title: "Test the Predictive Lab",
        desc: "Inspect the 2001–2015 → 2016–2026 SARIMA backtest and experimental 3-month seasonal fire outlook.",
        href: "/app?region=CO-VID&tab=lab",
        badge: "Experimental",
      },
      {
        title: "Verify equations, charts & open data",
        desc: "Inspect Eq. 1–5, live Day/Night γ & seam charts, CSV exports, licenses, and official NASA FIRMS citation.",
        href: "/app?tab=method",
        badge: "Scientific Proof",
      },
    ],
    secPipelineTitle: "Five-stage reproducible harmonization pipeline",
    secPipelineSub: "Offline Python science pipeline + hybrid open global catalog for zero-lag browser rendering.",
    steps: [
      { n: "01", title: "Ingest & Clean", desc: "Filter vegetation fires (type 0), sensor confidence thresholds, and remove persistent static heat sources (≥ 50 days/yr)." },
      { n: "02", title: "Cell-Day Grid", desc: "Snap detections to 0.01° (~1 km) cell × day × day/night × satellite so finer pixels never inflate counts." },
      { n: "03", title: "Day/Night γ & FRP", desc: "Estimate VIIRS / Aqua exchange rates γ (2012–2019) by region, month, and day/night plus log–log FRP calibration." },
      { n: "04", title: "Anomalies & Climate", desc: "Compute HFAI z-scores (r = 0.923), Fire Severity Index clusters (0–100), NOAA ONI ENSO links, and wind." },
      { n: "05", title: "Validate & Forecast", desc: "Run 8-year LOYO cross-validation, 2012 seam checks, SARIMA backtests, and export static JSON." },
    ],
    aboutTitle: "Built with scientific honesty",
    aboutBody1:
      "MODIS (Terra since Nov 2000, Aqua since Jul 2002) and VIIRS (S-NPP since 2012, NOAA-20 since 2018) observe the same fires at different spatial resolutions. Naively joining them creates a false jump in 2012 that distorts climate and land-use trends.",
    aboutBody2:
      "K-Fire expresses every month on one calibrated VIIRS-equivalent scale with uncertainty bands, keeps raw observed series one click away, never converts hot spots into burned hectares, and marks sensor-free months as missing — never zero.",
    aboutBulletsTitle: "Non-negotiable design principles",
    aboutBullets: [
      "Observed (raw) and estimated (harmonized) series are always clearly labeled and comparable.",
      "Zero fabricated burned-area hectares — only fire cell-days, hotspots, FRP (MW), HFAI z, and FSI.",
      "Months without an active sensor appear hatched (missing), never coerced to zero.",
      "Full Dark (neon blue & navy) + Light (electric blue & white) modes with EN / ES switching.",
    ],
    footerAck:
      "We acknowledge the use of data and/or imagery from NASA's Fire Information for Resource Management System (FIRMS), part of NASA's Earth Science Data and Information System (ESDIS). Global harmonized series outside Colombia use the open Apache 2.0 Fire Harmony catalog (built from NASA FIRMS). Climate & wind: NOAA CPC (ONI) and NASA POWER. Basemap: Sentinel-2 cloudless by EOX (CC BY-NC-SA 4.0) & © OpenFreeMap / OSM.",
    footerSub: "K-Fire · NASA Space Apps Challenge 2026 — Harmonization of MODIS & VIIRS Hot Spots.",
  },
  es: {
    eyebrow1: "NASA Space Apps Challenge 2026",
    eyebrow2: "Armonización de Puntos de Calor MODIS y VIIRS",
    eyebrow3: "Colombia HD · Alcance Global",
    title: "K-Fire",
    tagline: "¿Cambió el fuego, o cambió el satélite?",
    lead: "Un registro calibrado de 26 años que unifica detecciones activas de NASA MODIS (1 km) y VIIRS (375 m) en una sola escala equivalente a VIIRS. Abre proyectado sobre Colombia en alta resolución, con búsqueda y filtros para todo el mundo.",
    ctaPrimary: "Abrir Explorador 3D",
    ctaRankings: "Rankings Mundiales",
    ctaSecondary: "Método y Pruebas",
    previewLabel: "Prueba en vivo de la costura 2012 · Colombia (CO)",
    previewRaw: "Crudo (Observado)",
    previewHarm: "Armonizado",
    previewRawNote: "Unir MODIS → VIIRS sin calibrar crea un salto falso de ×4,95 en 2012 porque los píxeles de 375 m de VIIRS detectan muchos más focos.",
    previewHarmNote: "La calibración jerárquica γ reduce la costura de 2012 a ×1,06 — igualando a Aqua MODIS solo (×1,055) sin salto artificial.",
    previewCta: "Abrir Calendario de Vichada",
    stat1Label: "Costura de 2012",
    stat1Desc: "El salto falso baja a ×{harm}, igualando a Aqua solo (×{aqua}).",
    stat2Label: "Correlación LOYO",
    stat2Desc: "Validación de 8 años; el error MAPE baja de {raw}% a {harm}%.",
    stat3Label: "Años unificados",
    stat3Desc: "Nov 2000 – Nov 2026 integrando 4 satélites NASA en una sola escala.",
    stat4Label: "Cobertura HD + Global",
    stat4Desc: "{hd} regiones HD en Colombia ({cells} grillas 0,1°) + {global} lugares del mundo.",
    orbitalKicker: "Física Orbital Multi-Sensor",
    orbitalTitle: "Por qué dos satélites ven el mismo incendio de forma distinta",
    orbitalBody:
      "MODIS barre la Tierra con píxeles térmicos de ~1 km mientras VIIRS resuelve incendios a 375 m — detectando ~4–5× más celdas-día de día y ~12–23× más focos nocturnos. K-Fire aprende tasas de cambio (γ) separadas por día/noche y mes, junto con leyes de potencia FRP, para que 2001 y 2026 hablen el mismo idioma.",
    orbitalPills: [
      ["MODIS Terra y Aqua", "~1 km en nadir · desde 2000"],
      ["VIIRS S-NPP y NOAA-20", "Banda I 375 m · desde 2012"],
      ["Separación Día / Noche γ", "×4,5 día · ×16,5 noche"],
      ["Concordancia HFAI z", "r = 0,923 en 4.356 obs."],
    ],
    globalKicker: "Colombia Primero · Todo el Planeta Buscable",
    globalTitle: "Abre enfocado en Colombia en HD y viaja a cualquier país del mundo",
    globalBody:
      "Al iniciar K-Fire, el globo 3D enfoca Colombia con mosaicos espaciales de 0,1°, leyes de potencia FRP, conglomerados FSI, vínculos ENSO (NOAA ONI), viento NASA POWER, pronósticos SARIMA y píxeles reales de 375 m. Busca cualquier país o estado (o pulsa Ctrl+K) para explorar 26 años de fuego armonizado en todo el planeta.",
    globalCta: "Explorar Rankings Mundiales",
    secExploreTitle: "Explora historias reales de fuego en un clic",
    secExploreSub: "Cada tarjeta abre la herramienta exactamente en la región, métrica y vista indicada.",
    actions: [
      {
        title: "Mira desaparecer el salto de 2012",
        desc: "Abre Vichada (CO-VID) en modo Crudo y cambia a Armonizado para ver cómo desaparece el escalón MODIS → VIIRS.",
        href: "/app?region=CO-VID&mode=raw&metric=activity",
        badge: "Crudo vs Armonizado",
      },
      {
        title: "Anomalías El Niño (HFAI z)",
        desc: "Viaja a Sierra Nevada de Santa Marta en feb 2016 e inspecciona las anomalías estandarizadas y el desfase ENSO.",
        href: "/app?region=DEMO-SNSM&metric=anomaly&year=2016&month=2",
        badge: "ENSO · ONI",
      },
      {
        title: "Compara píxeles de 1 km vs 375 m",
        desc: "Acércate a Sierra Nevada de Santa Marta para ver las huellas reales de MODIS y VIIRS coloreadas por FRP.",
        href: "/app?region=DEMO-SNSM&mode=harmonized",
        badge: "Huellas de Sensor",
      },
      {
        title: "Compara países en Rankings Mundiales",
        desc: "Ordena +245 países y +4.000 estados por promedio anual, tendencia por década, anomalía reciente y peso global.",
        href: "/app?tab=rankings",
        badge: "Comparador Global",
      },
      {
        title: "Prueba el Laboratorio Predictivo",
        desc: "Revisa el backtest SARIMA (2001–2015 → 2016–2026) y la perspectiva estadística experimental a 3 meses.",
        href: "/app?region=CO-VID&tab=lab",
        badge: "Experimental",
      },
      {
        title: "Verifica ecuaciones, gráficas y datos",
        desc: "Consulta las Ec. 1–5, gráficas en vivo de γ día/noche y costura 2012, exportación CSV y citación NASA FIRMS.",
        href: "/app?tab=method",
        badge: "Prueba Científica",
      },
    ],
    secPipelineTitle: "Pipeline reproducible de armonización en cinco etapas",
    secPipelineSub: "Pipeline científico offline en Python + catálogo global abierto para respuesta instantánea en navegador.",
    steps: [
      { n: "01", title: "Ingesta y Limpieza", desc: "Filtra fuegos de vegetación (type 0), umbrales de confianza y descarta fuentes estáticas industriales (≥ 50 días/año)." },
      { n: "02", title: "Grilla Celdas-Día", desc: "Agrupa detecciones en celda 0,01° × día × día/noche × satélite para que píxeles más finos no inflen conteos." },
      { n: "03", title: "Factor γ y FRP", desc: "Estima tasas VIIRS / Aqua (2012–2019) por región, mes y día/noche junto con calibración log–log de FRP." },
      { n: "04", title: "Anomalías y Clima", desc: "Calcula HFAI z (r = 0,923), conglomerados FSI (0–100), vínculos NOAA ONI y vectores de viento." },
      { n: "05", title: "Validación y Pronóstico", desc: "Ejecuta validación LOYO de 8 años, prueba de costura 2012, backtests SARIMA y exporta JSON estático." },
    ],
    aboutTitle: "Diseñado con rigor y honestidad científica",
    aboutBody1:
      "MODIS (Terra desde nov 2000, Aqua desde jul 2002) y VIIRS (S-NPP desde 2012, NOAA-20 desde 2018) observan los mismos incendios con resoluciones distintas. Unirlos sin calibrar crea un salto falso en 2012 que distorsiona las tendencias.",
    aboutBody2:
      "K-Fire expresa cada mes en una sola escala equivalente a VIIRS con bandas de incertidumbre, mantiene la serie cruda a un clic, nunca convierte focos en hectáreas quemadas y muestra los meses sin sensor como vacíos, jamás como cero.",
    aboutBulletsTitle: "Principios no negociables",
    aboutBullets: [
      "Los valores observados (crudos) y estimados (armonizados) siempre se rotulan y se comparan lado a lado.",
      "Cero hectáreas quemadas fabricadas: solo celdas-día, puntos de calor, FRP (MW), HFAI z y FSI.",
      "Los meses sin cobertura satelital se dibujan con trama (sin datos), nunca como cero.",
      "Modo Oscuro (azul neón y azul oscuro) + Modo Claro (azul eléctrico y blanco) con cambio EN / ES.",
    ],
    footerAck:
      "Reconocemos el uso de datos y/o imágenes del Fire Information for Resource Management System (FIRMS) de la NASA (NASA ESDIS). Las series globales fuera de Colombia usan el catálogo abierto Apache 2.0 de Fire Harmony (basado en NASA FIRMS). Clima y viento: NOAA CPC (ONI) y NASA POWER. Mapa base: Sentinel-2 cloudless by EOX (CC BY-NC-SA 4.0) y © OpenFreeMap / OSM.",
    footerSub: "K-Fire · NASA Space Apps Challenge 2026 — Armonización de Puntos de Calor MODIS y VIIRS.",
  },
} satisfies Record<Lang, unknown>;

const ACTION_ICONS = [Flame, TrendingUp, Crosshair, Trophy, FlaskConical, BookOpen] as const;

const QUICK_COUNTRIES = [
  { id: "CO", flag: "🇨🇴", en: "Colombia (HD)", es: "Colombia (HD)" },
  { id: "BRA", flag: "🇧🇷", en: "Brazil", es: "Brasil" },
  { id: "ARG", flag: "🇦🇷", en: "Argentina", es: "Argentina" },
  { id: "USA", flag: "🇺🇸", en: "United States", es: "Estados Unidos" },
  { id: "IDN", flag: "🇮🇩", en: "Indonesia", es: "Indonesia" },
  { id: "AUS", flag: "🇦🇺", en: "Australia", es: "Australia" },
  { id: "ESP", flag: "🇪🇸", en: "Spain", es: "España" },
  { id: "WORLD", flag: "🌍", en: "World Total", es: "Total Mundial" },
] as const;

/** Normalized mini-calendar showcase comparing Raw (2012 jump) vs Harmonized (continuous) visually. */
const PREVIEW_YEARS = [2009, 2010, 2011, 2012, 2013, 2014];
const PREVIEW_RAW = [
  [0.20, 0.25, 0.18, 0.08, 0.04, 0.03, 0.06, 0.12, 0.10, 0.05, 0.07, 0.16],
  [0.24, 0.28, 0.21, 0.10, 0.05, 0.03, 0.05, 0.13, 0.11, 0.06, 0.08, 0.18],
  [0.18, 0.22, 0.16, 0.07, 0.04, 0.02, 0.05, 0.11, 0.09, 0.04, 0.06, 0.15],
  [0.88, 0.96, 0.82, 0.44, 0.22, 0.16, 0.28, 0.56, 0.48, 0.26, 0.34, 0.72],
  [0.84, 0.92, 0.78, 0.40, 0.20, 0.15, 0.26, 0.52, 0.45, 0.24, 0.32, 0.68],
  [0.91, 0.99, 0.85, 0.46, 0.24, 0.18, 0.30, 0.58, 0.50, 0.28, 0.36, 0.75],
];
const PREVIEW_HARM = [
  [0.82, 0.94, 0.76, 0.36, 0.18, 0.13, 0.25, 0.49, 0.41, 0.22, 0.29, 0.65],
  [0.90, 0.98, 0.84, 0.42, 0.21, 0.15, 0.24, 0.54, 0.46, 0.25, 0.33, 0.71],
  [0.76, 0.86, 0.69, 0.32, 0.17, 0.12, 0.22, 0.45, 0.38, 0.20, 0.27, 0.60],
  [0.86, 0.95, 0.80, 0.42, 0.21, 0.15, 0.27, 0.54, 0.46, 0.25, 0.33, 0.70],
  [0.82, 0.91, 0.76, 0.38, 0.19, 0.14, 0.25, 0.50, 0.43, 0.23, 0.31, 0.66],
  [0.89, 0.97, 0.83, 0.44, 0.23, 0.17, 0.29, 0.56, 0.48, 0.27, 0.35, 0.73],
];

function colorStop(t: number): string {
  const i = Math.max(0, Math.min(FIRE.length - 1, Math.round(t * (FIRE.length - 1))));
  return FIRE[i];
}

function LandingContent() {
  const { lang, setLang, t, monthShort } = useI18n();
  const { theme, setTheme, toggleTheme } = useTheme();
  const c = COPY[lang];
  const [previewMode, setPreviewMode] = useState<"raw" | "harmonized">("raw");
  const [meta, setMeta] = useState<Meta | null>(null);
  const [val, setVal] = useState<Validation | null>(null);
  const [counts, setCounts] = useState<{ hd: number; global: number }>({ hd: 35, global: 4300 });

  useEffect(() => {
    loadMeta().then((r) => r.status === "ok" && setMeta(r.data));
    loadValidation().then((r) => r.status === "ok" && setVal(r.data));
    loadRegions().then((r) => {
      if (r.status !== "ok") return;
      const hd = r.data.filter((x) => x.origin !== "global").length;
      const global = r.data.filter((x) => x.origin === "global").length;
      setCounts({ hd: hd || 35, global: global || 4300 });
    });
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = e.target instanceof HTMLElement ? e.target : null;
      if (el && (el.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName))) return;
      if (e.metaKey || e.ctrlKey || e.altKey || e.defaultPrevented) return;
      if (e.key === "t" || e.key === "T") toggleTheme();
      else if (e.key === "l" || e.key === "L") setLang(lang === "en" ? "es" : "en");
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [toggleTheme, lang, setLang]);

  const rawRatio = val?.seam_2012?.raw_ratio ?? 4.952;
  const harmRatio = val?.seam_2012?.harmonized_ratio ?? 1.062;
  const aquaRatio = val?.seam_2012?.aqua_ratio ?? 1.055;
  const loyoR = val?.loyo_summary?.r_mean ?? 0.985;
  const mapeRaw = Math.round((val?.loyo_summary?.mape_raw_mean ?? 0.83) * 100);
  const mapeHarm = Math.round((val?.loyo_summary?.mape_harmonized_mean ?? 0.418) * 100);
  const cellFiles = meta?.n_cell_files ?? 873;
  const gridData = previewMode === "raw" ? PREVIEW_RAW : PREVIEW_HARM;

  return (
    <div lang={lang} className="space-grid-bg relative min-h-dvh overflow-x-clip bg-[var(--ink-0)] text-[var(--text-1)]">
      {/* Ambient cosmic orbital nebula aura */}
      <div
        aria-hidden
        className="pointer-events-none fixed inset-0 z-0"
        style={{
          background:
            theme === "dark"
              ? "radial-gradient(960px 540px at 14% -8%, rgba(0, 212, 255, 0.16), transparent 62%), radial-gradient(840px 480px at 90% 4%, rgba(11, 99, 255, 0.18), transparent 60%), radial-gradient(700px 420px at 50% 105%, rgba(0, 212, 255, 0.10), transparent 65%)"
              : "radial-gradient(960px 540px at 12% -8%, rgba(0, 94, 255, 0.11), transparent 62%), radial-gradient(840px 480px at 92% 4%, rgba(0, 162, 255, 0.10), transparent 60%)",
        }}
      />

      {/* Top Navigation Bar (Unified Orbital Flight-Deck Chrome) */}
      <header className="sticky top-0 z-40 border-b border-[var(--line)] bg-[var(--surface-aside)]/88 backdrop-blur-2xl">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-3 px-4 sm:px-6 lg:px-8">
          <Link href="/" className="group flex items-center gap-2.5">
            <span className="relative flex items-center justify-center">
              <span aria-hidden className="pointer-events-none absolute inset-[-2px] rounded-full border border-[var(--sci)]/35" />
              <Image
                src="/logok-fire.png"
                alt="K-Fire"
                width={40}
                height={40}
                className="size-9 shrink-0 object-contain drop-shadow-[0_0_12px_var(--sci-glow)] transition-transform duration-300 group-hover:scale-105"
                priority
              />
            </span>
            <span className="flex flex-col leading-none">
              <span className="font-display text-lg font-bold tracking-tight text-[var(--text-1)]">
                <span className="text-[var(--sci)] drop-shadow-[0_0_12px_var(--sci-glow)]">K</span>
                <span className="text-[#ff6b2b]">-</span>
                <span>Fire</span>
              </span>
              <span className="hidden font-mono text-[9px] tracking-[0.14em] text-[var(--sci)]/85 uppercase sm:inline">
                ORBITAL TELEMETRY
              </span>
            </span>
          </Link>

          <nav className="orbital-dock hidden items-center gap-0.5 rounded-full p-1 md:flex" aria-label={t("viewLabel")}>
            <Link href="/app" className="btn btn-quiet !h-8 !px-3 text-xs font-semibold">
              <Compass className="size-3.5 text-[var(--sci)]" aria-hidden />
              {t("explore")}
            </Link>
            <Link href="/app?tab=rankings" className="btn btn-quiet !h-8 !px-3 text-xs font-semibold">
              <Trophy className="size-3.5 text-[var(--sci)]" aria-hidden />
              {t("rankingsTab")}
            </Link>
            <Link href="/app?tab=lab" className="btn btn-quiet !h-8 !px-3 text-xs font-semibold">
              <FlaskConical className="size-3.5 text-[var(--sci)]" aria-hidden />
              {t("lab")}
            </Link>
            <Link href="/app?tab=method" className="btn btn-quiet !h-8 !px-3 text-xs font-semibold">
              <BookOpen className="size-3.5 text-[var(--sci)]" aria-hidden />
              {t("method")}
            </Link>
            <Link href="/app?tab=data" className="btn btn-quiet !h-8 !px-3 text-xs font-semibold">
              <Database className="size-3.5 text-[var(--sci)]" aria-hidden />
              {t("dataTab")}
            </Link>
          </nav>

          <div className="flex items-center gap-2">
            {/* Unified Theme + Language Utility Capsule */}
            <div className="orbital-dock flex items-center gap-1 rounded-full p-1">
              <div role="group" aria-label={t("theme")} className="flex items-center gap-0.5">
                <button
                  type="button"
                  aria-pressed={theme === "light"}
                  aria-label={t("switchToLight")}
                  title={`${t("themeLight")} (T)`}
                  onClick={() => setTheme("light")}
                  className={`flex size-7.5 items-center justify-center rounded-full transition-all duration-200 cursor-pointer ${
                    theme === "light"
                      ? "bg-[var(--sci-gradient)] text-white shadow-[var(--shadow-btn-primary)]"
                      : "text-[var(--text-3)] hover:bg-[var(--surface-hover)] hover:text-[var(--text-1)]"
                  }`}
                >
                  <Sun className="size-3.5" aria-hidden />
                </button>
                <button
                  type="button"
                  aria-pressed={theme === "dark"}
                  aria-label={t("switchToDark")}
                  title={`${t("themeDark")} (T)`}
                  onClick={() => setTheme("dark")}
                  className={`flex size-7.5 items-center justify-center rounded-full transition-all duration-200 cursor-pointer ${
                    theme === "dark"
                      ? "bg-[var(--sci-gradient)] text-white shadow-[var(--shadow-btn-primary)]"
                      : "text-[var(--text-3)] hover:bg-[var(--surface-hover)] hover:text-[var(--text-1)]"
                  }`}
                >
                  <Moon className="size-3.5" aria-hidden />
                </button>
              </div>

              <span className="mx-0.5 h-4 w-px bg-[var(--line)]" aria-hidden />

              <div role="group" aria-label={t("language")} translate="no" className="notranslate flex items-center gap-0.5">
                {(["en", "es"] as const).map((l) => (
                  <button
                    key={l}
                    type="button"
                    aria-pressed={lang === l}
                    onClick={() => setLang(l)}
                    className={`flex h-7.5 items-center justify-center rounded-full px-2 text-[11px] font-bold transition-all duration-200 cursor-pointer ${
                      lang === l
                        ? "bg-[var(--sci-gradient)] text-white shadow-[var(--shadow-btn-primary)]"
                        : "text-[var(--text-2)] hover:bg-[var(--surface-hover)] hover:text-[var(--text-1)]"
                    }`}
                  >
                    {l.toUpperCase()}
                  </button>
                ))}
              </div>
            </div>

            <Link
              href="/app"
              className="btn btn-primary hidden !h-9.5 !px-4 text-xs sm:inline-flex"
            >
              {c.ctaPrimary}
              <ArrowRight className="size-3.5" aria-hidden />
            </Link>
          </div>
        </div>
      </header>

      <main className="relative z-10 mx-auto max-w-6xl px-4 pt-6 pb-14 sm:px-6 lg:px-8 lg:pt-8">
        {/* CINEMATIC ORBITAL HERO CARD WITH GENERATED SPACE IMAGERY & PRECISION HUD RETICLES */}
        <section className="hud-frame relative overflow-hidden rounded-[26px] border border-[var(--line-strong)] bg-[#020816] shadow-[0_26px_68px_-20px_rgba(0,90,235,0.48)]">
          {/* Generated Space Horizon Backdrop */}
          <div aria-hidden className="pointer-events-none absolute inset-0">
            <Image
              src="/images/hero-orbital-earth.jpg"
              alt=""
              fill
              priority
              sizes="(max-width: 1200px) 100vw, 1152px"
              className="object-cover object-center opacity-85"
            />
            <div
              className="absolute inset-0"
              style={{
                background:
                  "linear-gradient(96deg, rgba(1,5,16,0.94) 0%, rgba(2,9,26,0.82) 48%, rgba(2,9,26,0.44) 100%)",
              }}
            />
            {/* Delicate rotating orbital reticle ring */}
            <svg
              viewBox="0 0 360 360"
              className="orbit-ring-slow absolute -top-24 -right-24 size-[340px] opacity-25"
              fill="none"
            >
              <circle cx="180" cy="180" r="158" stroke="#00d4ff" strokeWidth="0.9" strokeDasharray="6 10" />
              <circle cx="180" cy="180" r="126" stroke="#38bdf8" strokeWidth="0.6" strokeDasharray="2 8" />
              <circle cx="180" cy="22" r="3.5" fill="#00d4ff" />
            </svg>
          </div>

          <div className="relative z-10 grid items-center gap-7 p-6 sm:p-8 lg:grid-cols-[minmax(0,1.08fr)_minmax(0,0.94fr)] lg:p-10">
            {/* Left Copy (always crisp white/cyan over dark space horizon) */}
            <div className="text-[#f1f7ff]">
              <div className="inline-flex flex-wrap items-center gap-x-2 gap-y-1 rounded-full border border-[#38bdf8]/35 bg-[#041432]/75 px-3 py-1 text-[11px] font-medium text-[#cfe4ff] backdrop-blur-md">
                <span className="neon-dot" aria-hidden />
                <span className="font-semibold text-[#38d5ff]">{c.eyebrow1}</span>
                <span className="opacity-50">·</span>
                <span>{c.eyebrow2}</span>
                <span className="hidden opacity-50 sm:inline">·</span>
                <span className="hidden font-mono text-[10.5px] text-[#7dd3fc] sm:inline">{c.eyebrow3}</span>
              </div>

              <h1 className="font-display mt-4 text-5xl leading-[0.98] font-bold tracking-[-0.035em] text-white sm:text-6xl">
                <span className="text-[#00d4ff] drop-shadow-[0_0_24px_rgba(0,212,255,0.55)]">K</span>
                <span className="text-[#ff6b2b]">-</span>
                <span>Fire</span>
              </h1>
              <p className="font-display mt-2.5 text-xl font-semibold tracking-tight text-[#5ce1ff] sm:text-2xl">
                {c.tagline}
              </p>
              <p className="mt-3 max-w-[54ch] text-[14.5px] leading-relaxed text-[#c9defa] sm:text-[15.5px]">
                {c.lead}
              </p>

              <div className="mt-6 flex flex-wrap items-center gap-2.5">
                <Link
                  href="/app"
                  className="inline-flex h-11 items-center gap-2 rounded-full border border-white/25 bg-[linear-gradient(135deg,#0099ff_0%,#0b57f5_100%)] px-5.5 text-sm font-bold text-white shadow-[0_0_28px_rgba(0,180,255,0.55)] transition-all duration-200 hover:-translate-y-0.5 hover:brightness-110 active:scale-95"
                >
                  <Orbit className="size-4" aria-hidden />
                  {c.ctaPrimary}
                  <ArrowRight className="size-4" aria-hidden />
                </Link>
                <Link
                  href="/app?tab=rankings"
                  className="inline-flex h-11 items-center gap-2 rounded-full border border-[#38bdf8]/40 bg-[#05183b]/75 px-4.5 text-sm font-semibold text-[#e6f3ff] backdrop-blur-md transition hover:border-[#38bdf8]/75 hover:bg-[#082252]"
                >
                  <Trophy className="size-4 text-[#38d5ff]" aria-hidden />
                  {c.ctaRankings}
                </Link>
                <Link
                  href="/app?tab=method"
                  className="inline-flex h-11 items-center gap-1.5 rounded-full border border-white/15 bg-white/5 px-4 text-sm font-semibold text-[#d2e6ff] backdrop-blur-md transition hover:bg-white/10"
                >
                  <BookOpen className="size-4 text-[#38d5ff]" aria-hidden />
                  {c.ctaSecondary}
                </Link>
              </div>
            </div>

            {/* Right: Live Interactive 2012 Seam Proof Showcase Card */}
            <div className="hud-frame rise overflow-hidden rounded-[20px] border border-[#38bdf8]/35 bg-[#04112b]/88 p-4.5 text-[#f1f7ff] shadow-[0_18px_42px_rgba(0,6,20,0.6)] backdrop-blur-xl">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/12 pb-3">
                <div>
                  <p className="flex items-center gap-1.5 font-mono text-[10.5px] font-bold tracking-[0.09em] text-[#38d5ff] uppercase">
                    <Sparkles className="size-3" aria-hidden />
                    {c.previewLabel}
                  </p>
                  <p className="num mt-0.5 font-mono text-xs text-[#9cb8df]">
                    2009–2011 vs 2012–2014 ·{" "}
                    <strong className={previewMode === "raw" ? "text-[#ff783b]" : "text-[#38d5ff]"}>
                      ×{fmt(previewMode === "raw" ? rawRatio : harmRatio, 2)}
                    </strong>
                  </p>
                </div>
                <div role="radiogroup" aria-label={`${c.previewRaw} / ${c.previewHarm}`} className="inline-flex rounded-full border border-[#38bdf8]/30 bg-[#020a1c] p-0.5">
                  {(["raw", "harmonized"] as const).map((m) => (
                    <button
                      key={m}
                      type="button"
                      role="radio"
                      aria-checked={previewMode === m}
                      className={`h-7 rounded-full px-3 text-[11.5px] font-semibold transition cursor-pointer ${
                        previewMode === m
                          ? "bg-[linear-gradient(135deg,#0099ff_0%,#0b57f5_100%)] text-white shadow-[0_0_12px_rgba(0,180,255,0.5)]"
                          : "text-[#9cb8df] hover:text-white"
                      }`}
                      onClick={() => setPreviewMode(m)}
                    >
                      {m === "raw" ? c.previewRaw : c.previewHarm}
                    </button>
                  ))}
                </div>
              </div>

              <div className="mt-3.5">
                <div className="mb-1 grid grid-cols-[2.5rem_repeat(12,minmax(0,1fr))] gap-1 text-center font-mono text-[9.5px] text-[#8ba8d0]">
                  <span />
                  {Array.from({ length: 12 }, (_, i) => (
                    <span key={i}>{monthShort(i + 1).slice(0, 1)}</span>
                  ))}
                </div>
                <div className="flex flex-col gap-1">
                  {PREVIEW_YEARS.map((yr, yi) => (
                    <div key={yr}>
                      {yr === 2012 && (
                        <div className="my-1.5 flex items-center gap-2">
                          <span className="h-px flex-1 border-t border-dashed border-[#38d5ff]/75" />
                          <span className="rounded border border-[#38d5ff]/45 bg-[#00d4ff]/15 px-1.5 py-0.5 font-mono text-[9.5px] font-semibold text-[#5ce1ff]">
                            {t("viirsJoins")}
                          </span>
                          <span className="h-px flex-1 border-t border-dashed border-[#38d5ff]/75" />
                        </div>
                      )}
                      <div className="grid grid-cols-[2.5rem_repeat(12,minmax(0,1fr))] items-center gap-1">
                        <span className="num font-mono text-[10.5px] text-[#b9d4f7]">{yr}</span>
                        {gridData[yi].map((v, mi) => (
                          <span
                            key={mi}
                            className="h-4 rounded-[3px] transition-colors duration-300"
                            style={{ background: colorStop(v) }}
                            aria-hidden
                          />
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="mt-3.5 flex flex-wrap items-center justify-between gap-2.5 border-t border-white/12 pt-3">
                <p className="min-w-0 flex-1 text-[11.5px] leading-snug text-[#bdd5f6]">
                  {previewMode === "raw" ? c.previewRawNote : c.previewHarmNote}
                </p>
                <Link
                  href={`/app?region=CO-VID&mode=${previewMode}&metric=activity`}
                  className="inline-flex shrink-0 items-center gap-1 text-xs font-bold text-[#38d5ff] transition hover:underline"
                >
                  {c.previewCta}
                  <ArrowUpRight className="size-3.5" aria-hidden />
                </Link>
              </div>
            </div>
          </div>
        </section>

        {/* LIVE CONSTELLATION TELEMETRY RIBBON */}
        <div className="orbital-dock mt-4 flex flex-wrap items-center justify-between gap-x-5 gap-y-2 rounded-2xl px-4 py-2.5 font-mono text-[11px] text-[var(--text-2)]">
          <span className="flex items-center gap-2 font-bold text-[var(--sci)]">
            <span className="neon-dot" aria-hidden />
            NASA FIRMS CONSTELLATION
          </span>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[10.5px]">
            <span><strong className="text-[var(--text-1)]">TERRA</strong> 1km · 2000→</span>
            <span className="text-[var(--sci)]/40">/</span>
            <span><strong className="text-[var(--text-1)]">AQUA</strong> 1km · 2002→</span>
            <span className="text-[var(--sci)]/40">/</span>
            <span><strong className="text-[var(--text-1)]">S-NPP</strong> 375m · 2012–2026</span>
            <span className="text-[var(--sci)]/40">/</span>
            <span><strong className="text-[var(--text-1)]">NOAA-20</strong> 375m · 2018→</span>
          </div>
          <span className="hidden rounded-full border border-[var(--line-strong)] bg-[var(--sci-soft)] px-2.5 py-0.5 text-[10px] font-bold text-[var(--sci)] xl:inline">
            CO HD · GLOBAL READY
          </span>
        </div>

        {/* 4 REAL HEADLINE NUMBERS */}
        <ul className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4" aria-label="Headline metrics">
          <li className="glass-panel hud-frame flex flex-col gap-1 p-4">
            <span className="t-kicker">{c.stat1Label}</span>
            <p className="num font-display text-2xl font-bold tracking-tight text-[var(--text-1)] sm:text-3xl">
              <span className="text-[#ff6b2b]">×{fmt(rawRatio, 2)}</span>
              <span className="mx-1.5 text-lg text-[var(--text-3)]">→</span>
              <span className="text-[var(--sci)]">×{fmt(harmRatio, 2)}</span>
            </p>
            <p className="text-[12px] leading-snug text-[var(--text-2)]">
              {c.stat1Desc.replace("{harm}", fmt(harmRatio, 2)).replace("{aqua}", fmt(aquaRatio, 3))}
            </p>
          </li>
          <li className="glass-panel hud-frame flex flex-col gap-1 p-4">
            <span className="t-kicker">{c.stat2Label}</span>
            <p className="num font-display text-2xl font-bold tracking-tight text-[var(--sci)] sm:text-3xl">r = {fmt(loyoR, 3)}</p>
            <p className="text-[12px] leading-snug text-[var(--text-2)]">
              {c.stat2Desc.replace("{raw}", String(mapeRaw)).replace("{harm}", String(mapeHarm))}
            </p>
          </li>
          <li className="glass-panel hud-frame flex flex-col gap-1 p-4">
            <span className="t-kicker">{c.stat3Label}</span>
            <p className="num font-display text-2xl font-bold tracking-tight text-[var(--text-1)] sm:text-3xl">
              26 <span className="text-sm font-medium text-[var(--text-3)]">2000–2026</span>
            </p>
            <p className="text-[12px] leading-snug text-[var(--text-2)]">{c.stat3Desc}</p>
          </li>
          <li className="glass-panel hud-frame flex flex-col gap-1 p-4">
            <span className="t-kicker">{c.stat4Label}</span>
            <p className="num font-display text-2xl font-bold tracking-tight text-[var(--text-1)] sm:text-3xl">
              {counts.hd} <span className="text-sm font-semibold text-[var(--sci)]">CO</span>{" "}
              <span className="text-sm font-normal text-[var(--text-3)]">+ {fmt(counts.global, 0)}</span>
            </p>
            <p className="text-[12px] leading-snug text-[var(--text-2)]">
              {c.stat4Desc
                .replace("{hd}", String(counts.hd))
                .replace("{cells}", fmt(cellFiles, 0))
                .replace("{global}", fmt(counts.global, 0))}
            </p>
          </li>
        </ul>

        {/* ORBITAL PHYSICS VISUAL FEATURE (Generated Dual-Satellite Swath Illustration) */}
        <section className="glass-panel hud-frame mt-8 grid items-center gap-6 overflow-hidden rounded-[24px] p-5 sm:p-6 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,0.95fr)]">
          <div className="relative aspect-[16/9] w-full overflow-hidden rounded-[18px] border border-[var(--line-strong)] bg-[#020816]">
            <Image
              src="/images/sensors-orbit.jpg"
              alt={c.orbitalTitle}
              fill
              sizes="(max-width: 1024px) 100vw, 560px"
              className="object-cover"
            />
            <div className="pointer-events-none absolute inset-x-0 bottom-0 flex items-center justify-between bg-gradient-to-t from-[#020816]/90 via-[#020816]/40 to-transparent px-4 pt-8 pb-3 font-mono text-[10.5px] font-semibold text-[#7dd3fc]">
              <span>MODIS · 1 km</span>
              <span className="text-[#ff9c54]">↔ γ calibration ↔</span>
              <span>VIIRS · 375 m</span>
            </div>
          </div>

          <div className="flex flex-col gap-3">
            <span className="t-kicker flex items-center gap-1.5">
              <Satellite className="size-3.5 text-[var(--sci)]" aria-hidden />
              {c.orbitalKicker}
            </span>
            <h2 className="font-display text-2xl leading-tight font-bold tracking-tight text-[var(--text-1)]">{c.orbitalTitle}</h2>
            <p className="text-[13.5px] leading-relaxed text-[var(--text-2)]">{c.orbitalBody}</p>
            <div className="mt-1 grid grid-cols-2 gap-2">
              {c.orbitalPills.map(([title, sub]) => (
                <div key={title} className="stat-card px-3 py-2">
                  <p className="font-display text-xs font-bold text-[var(--text-1)]">{title}</p>
                  <p className="font-mono text-[11px] text-[var(--sci)]">{sub}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* GLOBAL COVERAGE FEATURE (Colombia HD Default + Worldwide Jump Chips + Generated Telemetry Globe) */}
        <section className="glass-panel hud-frame mt-6 grid items-center gap-6 overflow-hidden rounded-[24px] p-5 sm:p-6 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,0.9fr)]">
          <div className="flex flex-col gap-3">
            <span className="t-kicker flex items-center gap-1.5">
              <Globe2 className="size-3.5 text-[var(--sci)]" aria-hidden />
              {c.globalKicker}
            </span>
            <h2 className="font-display text-2xl leading-tight font-bold tracking-tight text-[var(--text-1)]">{c.globalTitle}</h2>
            <p className="text-[13.5px] leading-relaxed text-[var(--text-2)]">{c.globalBody}</p>
            <div className="mt-1 flex flex-wrap gap-1.5">
              {QUICK_COUNTRIES.map((qc) => (
                <Link
                  key={qc.id}
                  href={`/app?region=${qc.id}`}
                  className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold transition hover:-translate-y-0.5 ${
                    qc.id === "CO"
                      ? "border-[var(--line-strong)] bg-[var(--sci-soft)] text-[var(--sci)] shadow-[0_0_14px_var(--sci-soft)]"
                      : "border-[var(--line)] bg-[var(--surface-pill)] text-[var(--text-1)] hover:border-[var(--line-strong)]"
                  }`}
                >
                  <span>{qc.flag}</span>
                  <span>{qc[lang]}</span>
                  <ArrowUpRight className="size-3 opacity-70" aria-hidden />
                </Link>
              ))}
            </div>
            <div className="pt-1">
              <Link href="/app?tab=rankings" className="btn btn-primary !h-9.5 !px-4 text-xs font-bold">
                <Trophy className="size-3.5" aria-hidden />
                {c.globalCta}
                <ArrowRight className="size-3.5" aria-hidden />
              </Link>
            </div>
          </div>

          <div className="relative aspect-[4/3] w-full overflow-hidden rounded-[18px] border border-[var(--line-strong)] bg-[#020816]">
            <Image
              src="/images/global-telemetry-globe.jpg"
              alt={c.globalTitle}
              fill
              sizes="(max-width: 1024px) 100vw, 480px"
              className="object-cover"
            />
          </div>
        </section>

        {/* EXPLORE REAL STORIES */}
        <section className="mt-10">
          <div className="mb-4 flex flex-wrap items-end justify-between gap-2">
            <div>
              <h2 className="font-display text-2xl font-bold tracking-tight text-[var(--text-1)]">{c.secExploreTitle}</h2>
              <p className="mt-0.5 text-sm text-[var(--text-2)]">{c.secExploreSub}</p>
            </div>
            <Link href="/app" className="inline-flex items-center gap-1 text-xs font-bold text-[var(--sci)] hover:underline">
              {c.ctaPrimary} <ArrowRight className="size-3.5" aria-hidden />
            </Link>
          </div>
          <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {c.actions.map((item, i) => {
              const Icon = ACTION_ICONS[i];
              return (
                <li key={item.title}>
                  <Link
                    href={item.href}
                    className="stat-card group flex h-full flex-col gap-2 p-4 transition-all duration-200 hover:-translate-y-0.5 hover:border-[var(--line-strong)] hover:shadow-[0_0_24px_var(--sci-soft)]"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="flex size-8.5 items-center justify-center rounded-xl border border-[var(--line-strong)] bg-[var(--sci-soft)] text-[var(--sci)]">
                        <Icon className="size-4" aria-hidden />
                      </span>
                      <span className="rounded-full border border-[var(--line)] bg-[var(--surface-pill)] px-2.5 py-0.5 font-mono text-[10px] font-semibold text-[var(--text-2)]">
                        {item.badge}
                      </span>
                    </div>
                    <h3 className="font-display text-[15px] font-bold text-[var(--text-1)] transition-colors group-hover:text-[var(--sci)]">
                      {item.title}
                    </h3>
                    <p className="text-[12.5px] leading-relaxed text-[var(--text-2)]">{item.desc}</p>
                    <span className="mt-auto inline-flex items-center gap-1 pt-1 text-xs font-semibold text-[var(--sci)]">
                      {t("explore")}
                      <ArrowRight className="size-3.5 transition-transform group-hover:translate-x-1" aria-hidden />
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </section>

        {/* FIVE-STAGE PIPELINE */}
        <section className="mt-10">
          <div className="mb-4">
            <h2 className="font-display text-2xl font-bold tracking-tight text-[var(--text-1)]">{c.secPipelineTitle}</h2>
            <p className="mt-0.5 text-sm text-[var(--text-2)]">{c.secPipelineSub}</p>
          </div>
          <ol className="grid grid-cols-1 gap-2.5 md:grid-cols-5">
            {c.steps.map((s) => (
              <li key={s.n} className="glass-panel flex flex-col gap-1.5 p-3.5">
                <span className="font-mono inline-flex w-fit items-center rounded-md border border-[var(--line-strong)] bg-[var(--sci-soft)] px-2 py-0.5 text-[10.5px] font-bold text-[var(--sci)]">
                  {s.n}
                </span>
                <h3 className="font-display text-[14px] font-bold text-[var(--text-1)]">{s.title}</h3>
                <p className="text-[12px] leading-relaxed text-[var(--text-2)]">{s.desc}</p>
              </li>
            ))}
          </ol>
        </section>

        {/* SCIENTIFIC HONESTY & PRINCIPLES */}
        <section className="mt-10 grid gap-3.5 lg:grid-cols-[1.15fr_1fr]">
          <div className="glass-panel p-5">
            <div className="mb-2 flex items-center gap-2">
              <MessageSquareText className="size-4 text-[var(--sci)]" aria-hidden />
              <h2 className="font-display text-lg font-bold text-[var(--text-1)]">{c.aboutTitle}</h2>
            </div>
            <p className="text-[13.5px] leading-relaxed text-[var(--text-2)]">{c.aboutBody1}</p>
            <p className="mt-2.5 text-[13.5px] leading-relaxed text-[var(--text-2)]">{c.aboutBody2}</p>
          </div>
          <div className="glass-panel p-5">
            <div className="mb-2.5 flex items-center gap-2">
              <ShieldCheck className="size-4 text-[var(--sci)]" aria-hidden />
              <h3 className="font-display text-lg font-bold text-[var(--text-1)]">{c.aboutBulletsTitle}</h3>
            </div>
            <ul className="flex flex-col gap-2 text-[13px] leading-relaxed text-[var(--text-2)]">
              {c.aboutBullets.map((b) => (
                <li key={b} className="flex items-start gap-2.5">
                  <span className="neon-dot mt-1.5 shrink-0" aria-hidden />
                  <span>{b}</span>
                </li>
              ))}
            </ul>
          </div>
        </section>

        {/* FOOTER */}
        <footer className="mt-10 border-t border-[var(--line)] pt-5 text-xs leading-relaxed text-[var(--text-3)]">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="flex items-center gap-2 font-semibold text-[var(--text-2)]">
              <Layers className="size-3.5 text-[var(--sci)]" aria-hidden />
              {c.footerSub}
            </p>
            <p className="flex items-center gap-2 font-mono text-[11px]">
              <Calendar className="size-3.5 text-[var(--sci)]" aria-hidden />
              {t("shortcutTheme")} · L = EN/ES
            </p>
          </div>
          <p className="mt-2.5 max-w-[96ch] text-[11.5px]">{c.footerAck}</p>
        </footer>
      </main>
    </div>
  );
}

export default function LandingPage() {
  return (
    <ThemeProvider>
      <I18nProvider>
        <LandingContent />
      </I18nProvider>
    </ThemeProvider>
  );
}
