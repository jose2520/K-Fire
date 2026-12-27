import type { Theme } from "./theme";

/**
 * Dual-theme visual system for map, calendar, charts and legends.
 *
 * - Dark theme: Deep orbital navy + neon electric blue (#00c8ff / #1d6bff).
 * - Light theme: Crisp alpine white + vivid electric blue (#0066ff / #00a2ff).
 *
 * Data color remains a single perceptually ordered sequential fire ramp (YlOrRd family)
 * so lightness falls monotonically under color-vision deficiency and never collides
 * with the electric-blue UI accent.
 */

/** Data ramp, low -> high. */
export const FIRE = ["#ffe45c", "#fec94a", "#fda63a", "#f97d2e", "#ec5326", "#cf2e21", "#a3171f", "#6e0d1a"];

/** CSS gradient for legends, identical stops to the calendar and the map. */
export const FIRE_GRADIENT = `linear-gradient(90deg, ${FIRE.join(", ")})`;

/** MapLibre color expression over a 0..1 property, evenly spaced FIRE stops. */
export function fireExpr(prop: string): unknown[] {
  const stops: unknown[] = [];
  FIRE.forEach((c, i) => stops.push(i / (FIRE.length - 1), c));
  return ["interpolate", ["linear"], ["get", prop], ...stops];
}

/** Time-series hues: harmonized wears a vivid crimson; raw sensors an ochre / teal pair (CVD-safe). */
export const SERIES = {
  modis: "#d49a35",
  viirs: "#18a8b5",
  harmonized: "#e13d64",
};

/** Default science neon blue (dark mode default). */
export const ACCENT = "#00c8ff";

export interface ThemePalette {
  accent: string;
  accentStrong: string;
  ui: {
    ground: string;
    surface: string;
    text1: string;
    text2: string;
    text3: string;
    line: string;
    grid: string;
    cellGap: string;
    tooltip: string;
    tooltipShadow: string;
  };
  noData: string;
  hatch: string;
  anomaly: Record<"below" | "normal" | "moderate" | "critical", string>;
  enso: Record<"el_nino" | "la_nina" | "neutral", string>;
  model: { line: string; band: string; train: string };
  regimes: Record<"R1" | "R2" | "R3", string>;
  marginRamp: [string, string];
  barMuted: string;
  barShadow: string;
  series: { modis: string; viirs: string; harmonized: string };
}

const DARK_PALETTE: ThemePalette = {
  accent: "#00d4ff",
  accentStrong: "#1769ff",
  ui: {
    ground: "#010511",
    surface: "rgba(5, 14, 34, 0.92)",
    text1: "#f4f9ff",
    text2: "#bfd6f4",
    text3: "#7898c4",
    line: "rgba(0, 200, 255, 0.28)",
    grid: "rgba(0, 200, 255, 0.11)",
    cellGap: "#020919",
    tooltip: "rgba(3, 10, 28, 0.97)",
    tooltipShadow: "0 14px 32px -8px rgba(0, 0, 0, 0.78), 0 0 22px rgba(0, 212, 255, 0.26)",
  },
  noData: "rgba(10, 25, 56, 0.65)",
  hatch: "rgba(0, 196, 255, 0.30)",
  anomaly: {
    below: "#2f86eb",
    normal: "#162a4d",
    moderate: "#f5a536",
    critical: "#dc3528",
  },
  enso: {
    el_nino: "#f27d3b",
    la_nina: "#2a9df4",
    neutral: "rgba(0, 184, 255, 0.20)",
  },
  model: {
    line: "#00c8ff",
    band: "rgba(0, 200, 255, 0.20)",
    train: "rgba(0, 184, 255, 0.07)",
  },
  regimes: {
    R1: "rgba(0, 168, 255, 0.14)",
    R2: "rgba(0, 168, 255, 0.26)",
    R3: "rgba(0, 184, 255, 0.42)",
  },
  marginRamp: ["#0a1b3a", "#143d7a"],
  barMuted: "rgba(0, 168, 255, 0.26)",
  barShadow: "rgba(0, 200, 255, 0.09)",
  series: {
    modis: "#e0a53c",
    viirs: "#18b8c4",
    harmonized: "#f43f6e",
  },
};

const LIGHT_PALETTE: ThemePalette = {
  accent: "#005eff",
  accentStrong: "#0040c8",
  ui: {
    ground: "#f4f8ff",
    surface: "rgba(255, 255, 255, 0.96)",
    text1: "#061530",
    text2: "#284168",
    text3: "#57719b",
    line: "rgba(0, 94, 255, 0.20)",
    grid: "rgba(0, 94, 255, 0.09)",
    cellGap: "#f8fbff",
    tooltip: "rgba(255, 255, 255, 0.98)",
    tooltipShadow: "0 14px 32px -8px rgba(6, 21, 48, 0.18), 0 0 18px rgba(0, 94, 255, 0.12)",
  },
  noData: "#edf3fc",
  hatch: "rgba(0, 102, 255, 0.24)",
  anomaly: {
    below: "#2575e6",
    normal: "#dce8f8",
    moderate: "#f09c2b",
    critical: "#c82d1f",
  },
  enso: {
    el_nino: "#e86f2c",
    la_nina: "#0074e8",
    neutral: "rgba(0, 102, 255, 0.16)",
  },
  model: {
    line: "#0066ff",
    band: "rgba(0, 102, 255, 0.15)",
    train: "rgba(0, 102, 255, 0.05)",
  },
  regimes: {
    R1: "rgba(0, 102, 255, 0.10)",
    R2: "rgba(0, 102, 255, 0.20)",
    R3: "rgba(0, 102, 255, 0.32)",
  },
  marginRamp: ["#edf4ff", "#bfd8ff"],
  barMuted: "rgba(0, 102, 255, 0.20)",
  barShadow: "rgba(0, 102, 255, 0.07)",
  series: {
    modis: "#b57d1f",
    viirs: "#0f8c96",
    harmonized: "#c8234e",
  },
};

export function getThemePalette(theme: Theme): ThemePalette {
  return theme === "light" ? LIGHT_PALETTE : DARK_PALETTE;
}

/** Legacy named exports (kept for static consumers and map layers). */
export const UI = DARK_PALETTE.ui;
export const NO_DATA = DARK_PALETTE.noData;
export const HATCH = DARK_PALETTE.hatch;
export const ANOMALY = DARK_PALETTE.anomaly;
export const ENSO = DARK_PALETTE.enso;
export const MODEL = DARK_PALETTE.model;

/** Experimental outlook badges: warm alert hues. */
export const ALERT = { yellow: "#f59e0b", red: "#ef4444" };

/** Wind arrows: white hairlines over imagery. */
export const WIND = "rgba(255,255,255,0.85)";

/** Sensor identity (outline / legend chips), kept out of the fire ramp. */
export const SENSOR = { modis: "#c28c2c", viirs: "#179aa6" };

/** Sample the data ramp at t in [0, 1]. */
export function fireAt(t: number): string {
  const i = Math.max(0, Math.min(FIRE.length - 1, Math.round(t * (FIRE.length - 1))));
  return FIRE[i];
}
