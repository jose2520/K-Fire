"use client";

import { useMemo } from "react";
import { Globe2, Sparkles } from "lucide-react";
import { useRegionAnalytics } from "@/lib/analytics";
import { countryFlag } from "@/lib/global";
import { useI18n } from "@/lib/i18n";
import { fmt, yearTotals } from "@/lib/series";
import { useRegion } from "@/lib/store";

/**
 * Automatic plain-language fire brief generated purely from the region's published harmonized
 * numbers (no AI, no server call). Explains the selected month vs normal, seasonality, record year,
 * and long-term direction in English or Spanish.
 */
export function FireBrief() {
  const region = useRegion();
  const a = useRegionAnalytics();
  const { lang, t, monthLong, monthShort } = useI18n();

  const summary = useMemo(() => {
    if (!region || !a.rows || !a.selected || !a.anomaly) return null;
    const { year, month } = a.selected;
    const an = a.anomaly;
    const mName = monthLong(month);
    const val = an.value;
    const med = an.median;
    const ratio = val != null && med != null && med > 0 ? val / med : null;

    // Multi-year shift: compare complete years 2003–2012 vs 2016–2025 (pure harmonized averages).
    const totals = yearTotals(a.rows, a.years, "harmonized").filter((x) => x.months === 12 && x.total != null);
    const early = totals.filter((x) => x.year >= 2003 && x.year <= 2012).map((x) => x.total as number);
    const recent = totals.filter((x) => x.year >= 2016 && x.year <= 2025).map((x) => x.total as number);
    const avg = (arr: number[]) => (arr.length ? arr.reduce((s, x) => s + x, 0) / arr.length : null);
    const earlyAvg = avg(early);
    const recentAvg = avg(recent);
    const shiftPct =
      earlyAvg != null && recentAvg != null && earlyAvg > 10 ? ((recentAvg - earlyAvg) / earlyAvg) * 100 : null;

    const unitShort = region.origin === "global" ? (lang === "es" ? "focos eq. VIIRS" : "VIIRS-eq. hotspots") : t("unit");
    const peakText = a.peak ? monthLong(a.peak) : null;
    const seasonText = a.season.length ? a.season.map((m) => monthShort(m)).join("–") : null;
    const rec = a.record;

    if (lang === "es") {
      const s1 =
        val == null
          ? `No hay observaciones satelitales publicadas para ${region.name} en ${mName} de ${year}.`
          : ratio != null
            ? `En ${mName} de ${year}, ${region.name} registró ${fmt(val, 0)} ${unitShort} armonizados (${ratio >= 1.15 ? `${fmt(ratio, 1)}× la mediana típica` : ratio <= 0.85 ? `${fmt((1 - ratio) * 100, 0)}% por debajo de lo típico` : "cerca de lo típico"} de ${fmt(med, 0)}${an.percentile != null ? `, percentil P${fmt(an.percentile, 0)}` : ""}).`
            : `En ${mName} de ${year}, ${region.name} registró ${fmt(val, 0)} ${unitShort} armonizados.`;

      const s2Parts: string[] = [];
      if (peakText) {
        s2Parts.push(
          seasonText
            ? `La temporada típica alcanza su pico en ${peakText} (${seasonText})`
            : `Su mes pico habitual es ${peakText}`,
        );
      }
      if (rec) {
        s2Parts.push(`el año récord del registro fue ${rec.year} (${fmt(rec.total, 0)})`);
      }
      const s2 = s2Parts.length ? `${s2Parts.join(" y ")}.` : "";

      const s3 =
        shiftPct != null
          ? Math.abs(shiftPct) < 12
            ? `Al comparar 2016–2025 frente a 2003–2012 en escala armonizada, el promedio anual se mantiene estable (${shiftPct >= 0 ? "+" : "−"}${fmt(Math.abs(shiftPct), 0)}%).`
            : `En escala armonizada, el promedio anual de 2016–2025 es ${fmt(Math.abs(shiftPct), 0)}% ${shiftPct > 0 ? "mayor" : "menor"} que en 2003–2012.`
          : "";

      return [s1, s2, s3].filter(Boolean).join(" ");
    }

    const s1 =
      val == null
        ? `No active-sensor observation is published for ${region.name} in ${mName} ${year}.`
        : ratio != null
          ? `In ${mName} ${year}, ${region.name} recorded ${fmt(val, 0)} harmonized ${unitShort} (${ratio >= 1.15 ? `${fmt(ratio, 1)}× its typical median` : ratio <= 0.85 ? `${fmt((1 - ratio) * 100, 0)}% below its typical median` : "near its typical median"} of ${fmt(med, 0)}${an.percentile != null ? `, P${fmt(an.percentile, 0)}` : ""}).`
          : `In ${mName} ${year}, ${region.name} recorded ${fmt(val, 0)} harmonized ${unitShort}.`;

    const s2Parts: string[] = [];
    if (peakText) {
      s2Parts.push(
        seasonText
          ? `Typical activity peaks in ${peakText} (${seasonText})`
          : `Typical activity peaks in ${peakText}`,
      );
    }
    if (rec) {
      s2Parts.push(`the record year since 2001 was ${rec.year} (${fmt(rec.total, 0)})`);
    }
    const s2 = s2Parts.length ? `${s2Parts.join(", and ")}.` : "";

    const s3 =
      shiftPct != null
        ? Math.abs(shiftPct) < 12
          ? `Comparing 2016–2025 against 2003–2012 on the harmonized scale, average annual activity is broadly steady (${shiftPct >= 0 ? "+" : "−"}${fmt(Math.abs(shiftPct), 0)}%).`
          : `On the harmonized scale, average annual activity during 2016–2025 runs ${fmt(Math.abs(shiftPct), 0)}% ${shiftPct > 0 ? "higher" : "lower"} than in 2003–2012.`
        : "";

    return [s1, s2, s3].filter(Boolean).join(" ");
  }, [region, a, lang, t, monthLong, monthShort]);

  if (!region || !summary) return null;

  const isGlobal = region.origin === "global";

  return (
    <div className="telemetry-screen border-l-2 border-l-[var(--sci)] px-4 py-3 text-[12.5px] leading-relaxed text-[var(--text-1)]">
      <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2">
        <span className="t-kicker flex items-center gap-1.5">
          <Sparkles className="size-3.5 text-[var(--sci)]" aria-hidden />
          {t("briefTitle")}
        </span>
        <span className="inline-flex items-center gap-1.5 rounded-full border border-[var(--line-strong)] bg-[var(--sci-soft)] px-2.5 py-0.5 font-mono text-[10px] font-bold text-[var(--sci)]">
          {isGlobal ? <Globe2 className="size-3" aria-hidden /> : <span>{countryFlag(region.country)}</span>}
          {isGlobal ? t("originGlobal") : t("originKfire")}
        </span>
      </div>
      <p className="text-[var(--text-1)]/95">{summary}</p>
    </div>
  );
}
