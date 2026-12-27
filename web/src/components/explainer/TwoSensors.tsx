"use client";

import { useId } from "react";
import { useI18n } from "@/lib/i18n";
import { SENSOR } from "@/lib/palette";
import { useTheme } from "@/lib/theme";

/**
 * "One fire, two sensors": the same fire footprint seen by one 1 km MODIS pixel and by the
 * 375 m VIIRS lattice. Pure SVG, dynamically styled for both Dark (neon blue + deep navy)
 * and Light (electric blue + crisp white) themes.
 */

const KM = 200;
const V = KM * 0.375;
const PANEL = 260;
const CX = PANEL / 2;
const CY = 128;

const FIRE: [number, number][] = Array.from({ length: 72 }, (_, i) => {
  const a = (i / 72) * Math.PI * 2;
  const r = 1 + 0.13 * Math.sin(3 * a + 0.6) + 0.07 * Math.cos(5 * a) + 0.04 * Math.sin(9 * a);
  const x = 78 * r * Math.cos(a);
  const y = 56 * r * Math.sin(a);
  const rot = -0.32;
  return [CX + x * Math.cos(rot) - y * Math.sin(rot), CY + x * Math.sin(rot) + y * Math.cos(rot)];
});
const FIRE_PATH = "M" + FIRE.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join("L") + "Z";

function inside(x: number, y: number): boolean {
  let hit = false;
  for (let i = 0, j = FIRE.length - 1; i < FIRE.length; j = i++) {
    const [xi, yi] = FIRE[i];
    const [xj, yj] = FIRE[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) hit = !hit;
  }
  return hit;
}

const GX0 = CX - 1.62 * V;
const GY0 = CY - 1.45 * V;
const VCELLS: { x: number; y: number; on: boolean }[] = [];
for (let i = 0; i < 4; i++) {
  for (let j = 0; j < 4; j++) {
    const x = GX0 + i * V;
    const y = GY0 + j * V;
    let on = false;
    for (let sx = 2; sx < V && !on; sx += 3) for (let sy = 2; sy < V && !on; sy += 3) on = inside(x + sx, y + sy);
    VCELLS.push({ x, y, on });
  }
}
const N_VIIRS = VCELLS.filter((c) => c.on).length;

interface DiagramColors {
  land0: string;
  land1: string;
  border: string;
  grid: string;
  title: string;
  sub: string;
  accent: string;
  modisHalo: string;
  viirsStroke: string;
  fireDash: string;
}

function Panel({
  dx,
  title,
  sub,
  land,
  clip,
  colors,
  children,
}: {
  dx: number;
  title: string;
  sub: string;
  land: string;
  clip: string;
  colors: DiagramColors;
  children: React.ReactNode;
}) {
  return (
    <g transform={`translate(${dx},0)`}>
      <rect x="0.5" y="0.5" width={PANEL - 1} height={PANEL - 1} rx="12" fill={`url(#${land})`} stroke={colors.border} />
      <g clipPath={`url(#${clip})`}>{children}</g>
      <text x="14" y="24" fontSize="13" fontWeight="700" fill={colors.title}>
        {title}
      </text>
      <text x="14" y="41" fontSize="11" fill={colors.sub}>
        {sub}
      </text>
    </g>
  );
}

export function TwoSensors({ compact = false }: { compact?: boolean }) {
  const { t } = useI18n();
  const { isDark } = useTheme();
  const uid = useId().replace(/:/g, "");
  const grad = `fire-${uid}`;
  const land = `land-${uid}`;
  const clip = `clip-${uid}`;

  const colors: DiagramColors = isDark
    ? {
        land0: "#081838",
        land1: "#040d21",
        border: "rgba(0, 200, 255, 0.36)",
        grid: "rgba(0, 200, 255, 0.22)",
        title: "#f4f8ff",
        sub: "#7f9cc4",
        accent: "#00c8ff",
        modisHalo: "rgba(0, 200, 255, 0.35)",
        viirsStroke: "#ffffff",
        fireDash: "rgba(255,255,255,0.72)",
      }
    : {
        land0: "#ffffff",
        land1: "#eaf3ff",
        border: "rgba(0, 102, 255, 0.30)",
        grid: "rgba(0, 102, 255, 0.18)",
        title: "#071733",
        sub: "#5b759e",
        accent: "#0066ff",
        modisHalo: "rgba(0, 102, 255, 0.24)",
        viirsStroke: "#ffffff",
        fireDash: "rgba(7,23,51,0.55)",
      };

  const fire = <path d={FIRE_PATH} fill={`url(#${grad})`} />;

  return (
    <figure className="flex flex-col gap-3">
      <svg
        viewBox={`0 0 ${PANEL * 2 + 40} ${PANEL + 46}`}
        className="h-auto w-full"
        role="img"
        aria-label={t("twoSensorsAlt", { n: N_VIIRS })}
        fontFamily="inherit"
      >
        <defs>
          <radialGradient id={grad} cx="46%" cy="52%" r="62%">
            <stop offset="0" stopColor="#fff1c1" />
            <stop offset="0.35" stopColor="#fdb85a" />
            <stop offset="0.7" stopColor="#f05a28" />
            <stop offset="1" stopColor="#a8161b" />
          </radialGradient>
          <linearGradient id={land} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor={colors.land0} />
            <stop offset="1" stopColor={colors.land1} />
          </linearGradient>
          <clipPath id={clip}>
            <rect x="1" y="1" width={PANEL - 2} height={PANEL - 2} rx="11.5" />
          </clipPath>
        </defs>

        <Panel dx={0} land={land} clip={clip} colors={colors} title={t("twoSensorsModis")} sub={t("twoSensorsModisSub")}>
          {[-1, 0, 1].map((k) => (
            <g key={k} stroke={colors.grid} strokeWidth="1" strokeDasharray="3 3">
              <line x1={CX - KM / 2 + k * KM} y1="0" x2={CX - KM / 2 + k * KM} y2={PANEL} />
              <line x1="0" y1={CY - KM / 2 + k * KM} x2={PANEL} y2={CY - KM / 2 + k * KM} />
            </g>
          ))}
          <rect x={CX - KM / 2} y={CY - KM / 2} width={KM} height={KM} fill={SENSOR.modis} fillOpacity="0.18" />
          {fire}
          <rect x={CX - KM / 2} y={CY - KM / 2} width={KM} height={KM} fill="none" stroke={colors.modisHalo} strokeWidth="4" />
          <rect x={CX - KM / 2} y={CY - KM / 2} width={KM} height={KM} fill="none" stroke={SENSOR.modis} strokeWidth="2.5" />
        </Panel>

        <Panel dx={PANEL + 40} land={land} clip={clip} colors={colors} title={t("twoSensorsViirs")} sub={t("twoSensorsViirsSub")}>
          {VCELLS.map((c, i) => (
            <rect key={i} x={c.x} y={c.y} width={V} height={V} fill="none" stroke={colors.grid} strokeDasharray="3 3" />
          ))}
          {fire}
          {VCELLS.filter((c) => c.on).map((c, i) => (
            <rect key={i} x={c.x + 1} y={c.y + 1} width={V - 2} height={V - 2} fill="#d3301f" fillOpacity="0.65" stroke={colors.viirsStroke} strokeWidth="1.5" />
          ))}
          <path d={FIRE_PATH} fill="none" stroke={colors.fireDash} strokeWidth="1" strokeDasharray="2 2" />
        </Panel>

        <g fontSize="13" fill={colors.title}>
          <text x={PANEL / 2} y={PANEL + 30} textAnchor="middle" fontWeight="700">
            {t("twoSensorsOne")}
          </text>
          <text x={PANEL * 1.5 + 40} y={PANEL + 30} textAnchor="middle" fontWeight="700">
            {t("twoSensorsMany", { n: N_VIIRS })}
          </text>
          <text x={PANEL + 20} y={CY + 5} textAnchor="middle" fontSize="20" fontWeight="700" fill={colors.accent}>
            =
          </text>
        </g>

        <g transform={`translate(14 ${PANEL - 18})`} fontSize="10" fill={colors.sub}>
          <line x1="0" y1="0" x2={KM / 2} y2="0" stroke={colors.accent} strokeWidth="1.6" />
          <line x1="0" y1="-4" x2="0" y2="4" stroke={colors.accent} strokeWidth="1.6" />
          <line x1={KM / 2} y1="-4" x2={KM / 2} y2="4" stroke={colors.accent} strokeWidth="1.6" />
          <text x={KM / 4} y="-6" textAnchor="middle">
            500 m
          </text>
        </g>
      </svg>
      <figcaption className={`max-w-[68ch] text-[var(--text-2)] ${compact ? "text-[12px]" : "text-[13px]"}`}>
        {t("twoSensorsCaption", { n: N_VIIRS })}
      </figcaption>
    </figure>
  );
}
