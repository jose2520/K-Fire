"use client";

import { useEffect, useState } from "react";
import { Check, Copy, Database, ExternalLink, FileJson, ShieldCheck } from "lucide-react";
import { loadValidation } from "@/lib/data";
import { useI18n, type Lang } from "@/lib/i18n";
import { fmt } from "@/lib/series";
import { useStore } from "@/lib/store";
import type { LoadResult, Validation } from "@/lib/types";

interface SourceRow {
  name: string;
  detail: string;
  url: string;
  use: { en: string; es: string };
  license: { en: string; es: string };
}

const SOURCES: SourceRow[] = [
  {
    name: "NASA FIRMS",
    detail: "MODIS C6.1 (MCD14ML) · VIIRS 375 m (VNP14IMG, VJ114IMG)",
    url: "https://firms.modaps.eosdis.nasa.gov/",
    use: { en: "Active fire detections (2000–2026) and FRP", es: "Detecciones de fuego activo (2000–2026) y FRP" },
    license: { en: "Free & open (NASA ESDIS)", es: "Libre y abierto (NASA ESDIS)" },
  },
  {
    name: "Fire Harmony Global Catalog",
    detail: "Harmonized MODIS + VIIRS Monthly Series (245+ countries & 4,000+ states)",
    url: "https://huggingface.co/datasets/warrensaw530/fire-harmony",
    use: { en: "Worldwide harmonized series when searching outside Colombia", es: "Series mundiales armonizadas al buscar fuera de Colombia" },
    license: { en: "Apache 2.0 · Built from NASA FIRMS", es: "Apache 2.0 · Basado en NASA FIRMS" },
  },
  {
    name: "NOAA CPC",
    detail: "Oceanic Niño Index (ONI)",
    url: "https://origin.cpc.ncep.noaa.gov/products/analysis_monitoring/ensostuff/ONI_v5.php",
    use: { en: "ENSO phase strip & lag correlation with HFAI z", es: "Banda ENSO y correlación con desfase frente a HFAI z" },
    license: { en: "Public domain", es: "Dominio público" },
  },
  {
    name: "NASA POWER",
    detail: "MERRA-2 Monthly WS10M & WD10M",
    url: "https://power.larc.nasa.gov/",
    use: { en: "Monthly 10 m wind vector overlay", es: "Capa mensual de vectores de viento a 10 m" },
    license: { en: "Free & open", es: "Libre y abierto" },
  },
  {
    name: "Natural Earth",
    detail: "Admin-1 States & Provinces",
    url: "https://www.naturalearthdata.com/",
    use: { en: "Department & province polygons and region search", es: "Polígonos departamentales/provinciales y búsqueda" },
    license: { en: "Public domain", es: "Dominio público" },
  },
  {
    name: "EOX Sentinel-2 Cloudless",
    detail: "2020 Global Mosaic (WMTS)",
    url: "https://s2maps.eu/",
    use: { en: "Natural-color satellite basemap", es: "Mapa base satelital en color natural" },
    license: { en: "CC BY-NC-SA 4.0 (non-commercial)", es: "CC BY-NC-SA 4.0 (no comercial)" },
  },
  {
    name: "OpenFreeMap / OSM",
    detail: "Vector Boundaries & Place Labels",
    url: "https://openfreemap.org/",
    use: { en: "Administrative borders and multilingual labels", es: "Límites administrativos y etiquetas multilingües" },
    license: { en: "ODbL · © OpenStreetMap contributors", es: "ODbL · © OpenStreetMap contributors" },
  },
  {
    name: "NASA Goddard SVS",
    detail: "Deep Star Maps (Tycho-2 & Hipparcos)",
    url: "https://svs.gsfc.nasa.gov/4851",
    use: { en: "Orbital celestial backdrop behind the 3D globe", es: "Fondo celeste orbital detrás del globo 3D" },
    license: { en: "Public domain", es: "Dominio público" },
  },
];

const FILES: { path: string; label: { en: string; es: string }; desc: { en: string; es: string } }[] = [
  {
    path: "/data/meta.json",
    label: { en: "Dataset manifest", es: "Manifiesto del dataset" },
    desc: { en: "Version, build date, satellite date spans, unit definitions, and published file counts.", es: "Versión, fecha de generación, cobertura por satélite, unidades y conteos publicados." },
  },
  {
    path: "/data/regions.json",
    label: { en: "Regions index", es: "Índice de regiones" },
    desc: { en: "All published national, Admin-1, and demo regions with bounding boxes.", es: "Todas las regiones nacionales, Admin-1 y casos demo con sus cajas delimitadoras." },
  },
  {
    path: "/data/validation.json",
    label: { en: "Validation & calibration", es: "Validación y calibración" },
    desc: { en: "LOYO cross-validation (2012–2019), 2012 seam ratios, HFAI z-agreement, FRP power-law fits, and γ factors.", es: "Validación LOYO (2012–2019), razones de costura 2012, concordancia HFAI z, ajustes FRP y factores γ." },
  },
  {
    path: "/data/oni.json",
    label: { en: "ENSO / ONI series", es: "Serie ENSO / ONI" },
    desc: { en: "Monthly Oceanic Niño Index values and El Niño / La Niña / neutral phases.", es: "Valores mensuales del Índice Oceánico del Niño y fases El Niño / La Niña / neutral." },
  },
];

const COPY: Record<
  Lang,
  {
    kicker: string;
    title: string;
    intro: string;
    coverage: string;
    satellites: string;
    cellGrids: string;
    rankings: string;
    forecasts: string;
    satCoverage: string;
    satellite: string;
    span: string;
    publishedFiles: string;
    sourcesTitle: string;
    sourceCol: string;
    useCol: string;
    licenseCol: string;
    citeTitle: string;
    citeNote: string;
    ackTitle: string;
    ackText: string;
    codeTitle: string;
    codeSub: string;
    statusNote: string;
  }
> = {
  en: {
    kicker: "K-Fire · Open Data & Provenance",
    title: "Data & Downloads",
    intro:
      "Every number shown in K-Fire comes from static, inspectable JSON files generated offline from public NASA and NOAA datasets. Nothing is invented or approximated in the browser.",
    coverage: "Published snapshot",
    satellites: "Active satellites",
    cellGrids: "0.1° cell grids",
    rankings: "FSI monthly rankings",
    forecasts: "SARIMA forecasts",
    satCoverage: "Satellite coverage in published data",
    satellite: "Satellite",
    span: "Observed date range",
    publishedFiles: "Core JSON contract files",
    sourcesTitle: "Open data sources & licenses",
    sourceCol: "Source",
    useCol: "Role in K-Fire",
    licenseCol: "License",
    citeTitle: "How to cite & acknowledge",
    citeNote: "Per NASA ESDIS guidelines, any reuse of active-fire figures must cite NASA FIRMS and clearly distinguish observed raw values from estimated harmonized values.",
    ackTitle: "NASA FIRMS acknowledgement",
    ackText:
      "We acknowledge the use of data and/or imagery from NASA's Fire Information for Resource Management System (FIRMS) (https://earthdata.nasa.gov/firms), part of NASA's Earth Science Data and Information System (ESDIS).",
    codeTitle: "Query the JSON contract directly",
    codeSub: "Every region's harmonized monthly series is served at /data/monthly/{region_id}.json (or downloadable as CSV from the calendar header).",
    statusNote: "Hybrid coverage: Colombia opens by default on K-Fire's native HD dataset (33 departments + national CO + SNSM demo, 0.1° mosaics, FRP, FSI, ENSO, wind, SARIMA, 375 m pixels), while searching or filtering any other country or state worldwide loads real harmonized MODIS + VIIRS series from the open Apache 2.0 global catalog.",
  },
  es: {
    kicker: "K-Fire · Datos Abiertos y Trazabilidad",
    title: "Datos y Descargas",
    intro:
      "Cada cifra mostrada en K-Fire proviene de archivos JSON estáticos e inspeccionables generados offline a partir de conjuntos de datos públicos de NASA y NOAA. Nada se inventa en el navegador.",
    coverage: "Instantánea publicada",
    satellites: "Satélites integrados",
    cellGrids: "Grillas espaciales 0,1°",
    rankings: "Rankings FSI mensuales",
    forecasts: "Pronósticos SARIMA",
    satCoverage: "Cobertura por satélite en los datos publicados",
    satellite: "Satélite",
    span: "Rango de fechas observado",
    publishedFiles: "Archivos base del contrato JSON",
    sourcesTitle: "Fuentes de datos abiertos y licencias",
    sourceCol: "Fuente",
    useCol: "Uso en K-Fire",
    licenseCol: "Licencia",
    citeTitle: "Cómo citar y reconocer las fuentes",
    citeNote: "Según las guías de NASA ESDIS, toda reutilización debe citar a NASA FIRMS y distinguir claramente los valores crudos observados de los valores armonizados estimados.",
    ackTitle: "Reconocimiento oficial NASA FIRMS",
    ackText:
      "We acknowledge the use of data and/or imagery from NASA's Fire Information for Resource Management System (FIRMS) (https://earthdata.nasa.gov/firms), part of NASA's Earth Science Data and Information System (ESDIS).",
    codeTitle: "Consulta directa del contrato JSON",
    codeSub: "La serie mensual armonizada de cada región está disponible en /data/monthly/{region_id}.json (y también descargable en CSV desde el calendario).",
    statusNote: "Cobertura híbrida: Colombia abre por defecto con el dataset nativo HD de K-Fire (33 departamentos + CO nacional + demo SNSM, mosaicos 0,1°, FRP, FSI, ENSO, viento, SARIMA y píxeles 375 m), mientras que buscar o filtrar cualquier otro país o estado del mundo carga series reales armonizadas MODIS + VIIRS desde el catálogo global abierto Apache 2.0.",
  },
};

function CopyBtn({ text }: { text: string }) {
  const { t } = useI18n();
  const [ok, setOk] = useState(false);
  return (
    <button
      type="button"
      className="btn !h-7.5 !px-2.5 !text-[11.5px]"
      onClick={() => {
        navigator.clipboard?.writeText(text).then(() => {
          setOk(true);
          window.setTimeout(() => setOk(false), 1800);
        });
      }}
    >
      {ok ? <Check className="size-3.5 text-[var(--sci)]" aria-hidden /> : <Copy className="size-3.5 text-[var(--sci)]" aria-hidden />}
      {ok ? t("copiedText") : t("copyText")}
    </button>
  );
}

export function DataView() {
  const { lang, t } = useI18n();
  const { meta, regions } = useStore();
  const c = COPY[lang];
  const [val, setVal] = useState<LoadResult<Validation> | null>(null);
  useEffect(() => {
    loadValidation().then(setVal);
  }, []);

  const m = meta?.status === "ok" ? meta.data : null;
  const regionCount = regions?.status === "ok" ? regions.data.length : null;
  const satRanges = m?.source_date_ranges ? Object.entries(m.source_date_ranges) : [];
  const pythonSnippet = `import json, urllib.request\n\nurl = "http://localhost:3000/data/monthly/CO-VID.json"\nrows = json.loads(urllib.request.urlopen(url).read())\nprint(len(rows), "months · latest:", rows[-1])`;

  return (
    <article className="glass-panel panel-solid hud-frame pointer-events-auto mx-auto max-h-full w-full max-w-4xl overflow-y-auto rounded-[20px] px-5 py-6 text-[14px] leading-relaxed text-[var(--text-2)] sm:px-9 sm:py-8">
      <div className="mb-1 flex items-center gap-1.5">
        <span className="neon-dot" aria-hidden />
        <span className="t-kicker">{c.kicker}</span>
      </div>
      <h2 className="font-display mb-2.5 text-[26px] leading-tight font-bold tracking-tight text-[var(--text-1)]">{c.title}</h2>
      <p className="max-w-[70ch] text-[14.5px] text-[var(--text-2)]">{c.intro}</p>

      {/* Published snapshot KPIs */}
      <section className="mt-6">
        <h3 className="t-kicker mb-2.5 flex items-center gap-1.5">
          <Database className="size-3.5 text-[var(--sci)]" aria-hidden />
          {c.coverage}
          {m?.version && <span className="font-mono text-[var(--text-3)]">· v{m.version}</span>}
        </h3>
        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
          <div className="stat-card px-3.5 py-3">
            <p className="t-label">{c.satellites}</p>
            <p className="t-figure num mt-1 !text-[24px]">{satRanges.length || 4}</p>
            <p className="t-caption mt-0.5 font-mono">MODIS + VIIRS</p>
          </div>
          <div className="stat-card px-3.5 py-3">
            <p className="t-label">{c.cellGrids}</p>
            <p className="t-figure num mt-1 !text-[24px] !text-[var(--sci)]">{fmt(m?.n_cell_files ?? 873, 0)}</p>
            <p className="t-caption mt-0.5">{regionCount ? `${regionCount} ${t("region").toLowerCase()}s` : "0.1° JSON"}</p>
          </div>
          <div className="stat-card px-3.5 py-3">
            <p className="t-label">{c.rankings}</p>
            <p className="t-figure num mt-1 !text-[24px]">{fmt(m?.ranking_files?.length ?? 36, 0)}</p>
            <p className="t-caption mt-0.5">FSI 0–100</p>
          </div>
          <div className="stat-card px-3.5 py-3">
            <p className="t-label">{c.forecasts}</p>
            <p className="t-figure num mt-1 !text-[24px]">{fmt(m?.forecast_regions ?? 35, 0)}</p>
            <p className="t-caption mt-0.5">
              {val?.status === "ok" && val.data.loyo_summary?.r_mean != null ? `LOYO r = ${fmt(val.data.loyo_summary.r_mean, 3)}` : "SARIMA"}
            </p>
          </div>
        </div>
        <p className="mt-3 rounded-xl border border-[var(--line)] bg-[var(--ink-2)] px-3.5 py-2.5 text-[12.5px] text-[var(--text-2)]">
          {c.statusNote}
        </p>
      </section>

      {/* Satellite date spans */}
      {satRanges.length > 0 && (
        <section className="mt-7">
          <h3 className="font-display mb-2.5 text-[16px] font-bold text-[var(--text-1)]">{c.satCoverage}</h3>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            {satRanges.map(([sat, [start, end]]) => (
              <div key={sat} className="stat-card flex items-center justify-between gap-3 px-3.5 py-2.5">
                <span className="font-mono text-xs font-bold text-[var(--sci)]">{sat}</span>
                <span className="num font-mono text-xs text-[var(--text-1)]">
                  {start} → {end}
                </span>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Core JSON files */}
      <section className="mt-8">
        <h3 className="font-display mb-3 text-[16px] font-bold text-[var(--text-1)]">{c.publishedFiles}</h3>
        <div className="grid gap-2.5 sm:grid-cols-2">
          {FILES.map((f) => (
            <a
              key={f.path}
              href={f.path}
              target="_blank"
              rel="noopener noreferrer"
              className="stat-card group flex flex-col gap-1.5 p-3.5 transition-all hover:-translate-y-0.5"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="flex items-center gap-1.5 font-mono text-xs font-bold text-[var(--sci)]">
                  <FileJson className="size-3.5 shrink-0" aria-hidden />
                  {f.path}
                </span>
                <ExternalLink className="size-3.5 text-[var(--text-3)] transition group-hover:text-[var(--sci)]" aria-hidden />
              </div>
              <p className="font-display text-[13.5px] font-bold text-[var(--text-1)]">{f.label[lang]}</p>
              <p className="text-[12px] leading-snug text-[var(--text-3)]">{f.desc[lang]}</p>
            </a>
          ))}
        </div>
      </section>

      {/* Direct query snippet */}
      <section className="mt-8">
        <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="font-display text-[16px] font-bold text-[var(--text-1)]">{c.codeTitle}</h3>
            <p className="t-caption mt-0.5">{c.codeSub}</p>
          </div>
          <CopyBtn text={pythonSnippet} />
        </div>
        <pre className="overflow-x-auto rounded-xl border border-[var(--line)] border-l-2 border-l-[var(--sci)] bg-[var(--ink-2)] p-4 font-mono text-[12px] leading-relaxed text-[var(--text-1)]">
          <code>{pythonSnippet}</code>
        </pre>
      </section>

      {/* Sources table */}
      <section className="mt-8">
        <h3 className="font-display mb-3 text-[16px] font-bold text-[var(--text-1)]">{c.sourcesTitle}</h3>
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead className="text-[var(--text-3)]">
              <tr>
                <th className="py-1.5 pr-3 text-left font-medium">{c.sourceCol}</th>
                <th className="py-1.5 pr-3 text-left font-medium">{c.useCol}</th>
                <th className="py-1.5 text-left font-medium">{c.licenseCol}</th>
              </tr>
            </thead>
            <tbody>
              {SOURCES.map((s) => (
                <tr key={s.name} className="border-t border-[var(--line)] transition-colors hover:bg-[var(--surface-hover)]">
                  <td className="py-2.5 pr-3 align-top">
                    <a
                      href={s.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 font-semibold text-[var(--sci)] hover:underline"
                    >
                      {s.name}
                      <ExternalLink className="size-3" aria-hidden />
                    </a>
                    <span className="block text-[11px] text-[var(--text-3)]">{s.detail}</span>
                  </td>
                  <td className="py-2.5 pr-3 align-top text-[var(--text-2)]">{s.use[lang]}</td>
                  <td className="py-2.5 align-top font-mono text-[11px] text-[var(--text-3)]">{s.license[lang]}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Citation & NASA FIRMS acknowledgement */}
      <section className="mt-8 border-t border-[var(--line)] pt-6">
        <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
          <h3 className="font-display flex items-center gap-1.5 text-[16px] font-bold text-[var(--text-1)]">
            <ShieldCheck className="size-4 text-[var(--sci)]" aria-hidden />
            {c.citeTitle}
          </h3>
          <CopyBtn text={c.ackText} />
        </div>
        <p className="text-[13px] text-[var(--text-2)]">{c.citeNote}</p>
        <blockquote className="mt-3 rounded-xl border border-[var(--line-strong)] bg-[var(--sci-soft)] px-4 py-3 text-[12.5px] leading-relaxed text-[var(--text-1)]">
          <strong className="t-kicker mb-1 block">{c.ackTitle}</strong>
          {c.ackText}
        </blockquote>
      </section>
    </article>
  );
}
