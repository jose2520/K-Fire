# K-Fire

**One consistent burning-activity calendar from MODIS and VIIRS hot spots (2000–2026), built over an interactive 3D orbital globe.**

NASA Space Apps Challenge 2026 — *"Harmonization of MODIS and VIIRS Hot Spots"* (challenge authored by CONAE).

> **Did the fire change, or the satellite?**  
> **K-Fire** unifies 26 years of active-fire detections from **MODIS** (Terra/Aqua, 1 km, since Nov 2000) and **VIIRS** (S-NPP/NOAA-20, 375 m, since Jan 2012) into a single calibrated VIIRS S-NPP equivalent scale — removing the artificial 2012 sensor jump while keeping raw observed series, uncertainty bands, anomalies, climate links, and seasonal outlooks one click away.

---

## The problem in one paragraph

Satellites have recorded thermal fire hot spots since November 2000, but the record spans two different sensor generations. **MODIS** (1 km pixels) flew alone until 2012; **VIIRS** (375 m pixels) sees far smaller and cooler fires and generates several times more detections for the exact same burn. Simply stitching raw MODIS and VIIRS counts together creates an artificial **×4.95 jump in 2012** across Colombia (and up to ×9–×11 in several departments) that swamps real fire trends. **K-Fire** normalizes detections to 1 km fire cell-days, learns a hierarchical region × month × day/night exchange rate `γ` over the 2012–2019 Aqua/S-NPP overlap (plus a log–log FRP power law), and produces one continuous burning calendar with `p5–p95` uncertainty bands.

---

## Headline validation results (published dataset)

All metrics below come directly from running the Python pipeline on real NASA FIRMS data and are published in `web/public/data/validation.json`:

| Check | Raw (Unadjusted) | Harmonized (K-Fire) | Reference / Note |
| :--- | :---: | :---: | :--- |
| **2012 seam ratio** (mean 2012–2014 / 2009–2011, Colombia) | **×4.95** | **×1.06** | Aqua-only reference: **×1.055** |
| **LOYO cross-validation MAPE** (2012–2019, held-out years) | **83%** | **42%** | Pooled Admin-1 region-months (`n ≈ 278/yr`) |
| **LOYO correlation `r`** (2012–2019) | — | **0.985** | Mean Pearson `r` across all 8 held-out years |
| **HFAI `z` agreement** (per-sensor vs harmonized baseline) | — | **r = 0.923** | `n = 4,356` Admin-1 region-months (2012–2022) |
| **FRP power-law calibration** (Eq. 2, Colombia national) | — | **R² = 0.988** | `ln(FRP_VIIRS) = ln(α) + β·ln(FRP_MODIS)` |

---

## How it works

```text
NASA FIRMS CSV (MODIS C6.1 + VIIRS 375 m)
  -> clean & static heat-source filter (>= 50 days/yr in ~1 km cell)
  -> 0.01 deg fire cell-days (unique cell x UTC day x day/night x satellite)
  -> 0.1 deg monthly spatial grids & Admin-1 regional aggregation
  -> hierarchical gamma calibration (2012-2019 overlap) + log-log FRP power law
  -> HFAI z-score anomalies + Fire Severity Index (FSI) clusters + ENSO/ONI & NASA POWER wind
  -> LOYO validation, 2012 seam tests & seasonal SARIMA backtest/outlook
  -> static JSON contract (web/public/data/) -> Next.js Web App + AI Assistant
```

### Pipeline modules (`pipeline/`)

| Stage | Module | What it does |
| :--- | :--- | :--- |
| Configuration | `pipeline/config.py` | Shared paths, satellite mission dates, confidence thresholds, overlap years, and countries (`CO`, `AR`). |
| Boundaries | `pipeline/regions.py` | Downloads Natural Earth Admin-1 polygons (`CO`, `AR`) and registers demo case bounding boxes (`DEMO-SNSM`, `DEMO-CHILECITO`). |
| Acquisition | `pipeline/download_firms.py` | Resumable chunked NASA FIRMS area API downloader (standard archive `SP` + near-real-time `NRT`). |
| Normalization | `pipeline/firms_io.py` | Unified reader for MODIS/VIIRS archive and NRT CSVs, sensor/satellite inference, vegetation fire (`type == 0`) and confidence filters, and static-source removal. |
| Harmonization | `pipeline/harmonize.py` | 1 km cell-day deduplication, hierarchical shrinkage `γ` (`VIIRS / Aqua`), `k2` (`NOAA-20 / S-NPP`), Terra-to-Aqua bridge, 50/50 overlap blending, `p5–p95` uncertainty, FRP power-law fit, HFAI `z` anomalies, LOYO, and 2012 seam validation. |
| Severity | `pipeline/fsi.py` | 8-neighbour contiguous 0.1° clustering and composite Fire Severity Index (`0.45·FRP_norm + 0.35·A_norm + 0.20·D_norm`, 0–100; never burned hectares). |
| Sensor Footprints | `pipeline/pixels.py` | Exports true MODIS (~1 km) and VIIRS (375 m) detection footprints for close-zoom inspection in demo regions. |
| Ocean–Climate | `pipeline/climate.py` | Fetches NOAA CPC Oceanic Niño Index (`ONI`) and computes best-lag correlation (`0–6` months) and mean HFAI `z` by ENSO phase. |
| Wind Context | `pipeline/wind.py` | Downloads monthly 10 m wind (`WS10M`, `WD10M`) from NASA POWER (MERRA-2) and converts to `u/v` vector grids. |
| Predictive Lab | `pipeline/forecast.py` | Seasonal SARIMA on `log(1 + X)`: 2001–2015 → 2016+ backtest (MAPE, 80% interval coverage) and experimental 3-month anomaly probabilities (`P(z > 1)`, `P(z > 2)`). |
| Orchestrator | `pipeline/process.py` | End-to-end builder writing the static JSON contract to `web/public/data/`. |

All core statistical and data-quality invariants are verified by **31 automated tests** in `pipeline/tests/` (`test_pipeline.py` and `test_process_smoke.py`).

---

## Web application (`web/`)

Built with **Next.js 16 (App Router) + React 19 + TypeScript + Tailwind CSS v4 + MapLibre GL JS (3D Globe) + Apache ECharts**:

- **Space-Inspired Landing / Project Hub (`/`)**: Bespoke orbital Earth-observation visuals (`web/public/images/`), interactive **2012 Seam Proof** preview (`Raw` vs `Harmonized`), live headline stats from `validation.json` & `meta.json`, MODIS vs VIIRS orbital physics showcase, one-click global country shortcuts, and 5-stage pipeline overview.
- **3D Orbital Explorer (`/app`)**: Opens focused directly on **Colombia in HD** (`0.1°` spatial mosaics, smoothed Thermal density, monthly 10 m wind vectors, and true MODIS 1 km vs VIIRS 375 m sensor footprints), while letting users search, filter, and fly to **245+ countries and 4,000+ states worldwide** via a cached server-side proxy (`/api/global/[...path]`) backed by the open Apache 2.0 global harmonized catalog (built from NASA FIRMS).
- **Burning Calendar, Automated Fire Brief & Region Comparison**: Plain-language bilingual `FireBrief` narrative, month × year heatmap (`Activity` / `HFAI z` / `FRP`), `Raw / Harmonized` switch, ENSO/ONI phase strip, multi-region overlay (`Absolute` or `Base = 100` index), 2× PNG chart snapshots, Event Mode ranking, FSI cluster ranking, and full 15-column CSV export.
- **World Harmonized Rankings (`/app?tab=rankings`)**: Sortable, filterable global screener across countries, states, and continents (annual mean, global fire share %, latest vs normal, decade trend %, peak month, record year, CSV export, and one-click globe flight).
- **Predictive Lab (`/app?tab=lab`)**: Historical SARIMA backtest chart (2001–2015 train → 2016+ test), MAPE/coverage metrics, and experimental 3-month outlook table with alert thresholds.
- **Scientific Method (`/app?tab=method`)**: Plain-language pipeline steps, interactive *"One fire, two sensors"* SVG explainer, full report equations (Eq. 1–5), **3 live interactive validation charts** (Day vs Night `γ` exchange rate, 2012 seam ratios by Colombian department, and LOYO MAPE drop), validation tables, and documented limitations.
- **Open Data & Provenance (`/app?tab=data`)**: Dataset manifest, satellite coverage spans, direct JSON contract links, copyable Python snippet, open licenses table, and official NASA FIRMS attribution.
- **Quick Navigation & Dual-Theme Bilingual UI**: Global Command Palette (`Ctrl/Cmd+K`), Keyboard Shortcuts help (`?`), **Dark Mode** (neon blue & deep orbital navy) + **Light Mode** (electric blue & alpine white; `T`), and full **English / Spanish (`EN / ES`; `L`)** switching.
- **K-Fire AstroBot (AI Assistant)**: Optional Anthropic tool-calling assistant (`/api/assistant`) grounded strictly in published JSON files — never fabricates figures.

---

## Quick Start

### Prerequisites

- **Node.js** `>= 20` and **npm** (for `web/`).
- **Python** `>= 3.12` (only needed to run `pytest` or regenerate `web/public/data/`).

### 1. Run the Web App (`web/`)

Precomputed data for Colombia (`35` regions, `873` cell grids, `36` FSI rankings, `35` SARIMA forecasts, ONI, wind, and validation) is already included in `web/public/data/`.

```bash
cd web
npm install
npm run dev
```

- Landing / Hub Page: **http://localhost:3000**
- Interactive 3D Explorer: **http://localhost:3000/app**

```bash
# Type check, lint, unit tests, and production build
npx tsc --noEmit
npm run lint
npm test
npm run build
```

*(Optional — AI Assistant)* Copy `web/.env.example` to `web/.env.local` and set your server-side Anthropic key:

```env
ANTHROPIC_API_KEY=sk-ant-...
# Optional model override:
# ANTHROPIC_MODEL=claude-haiku-4-5
```

### 2. Run the Python Pipeline & Tests (`pipeline/`)

```bash
cd pipeline
python -m venv .venv

# Windows PowerShell:
.venv\Scripts\python -m pip install -r requirements.txt
# macOS / Linux:
# .venv/bin/python -m pip install -r requirements.txt

# Fetch Admin-1 boundaries and run all 31 unit & smoke tests:
.venv\Scripts\python regions.py --countries CO,AR
.venv\Scripts\python -m pytest -v
```

#### Regenerate data from NASA FIRMS (Optional — e.g., to add Argentina `AR`)

1. Request a free `MAP_KEY` at https://firms.modaps.eosdis.nasa.gov/api/map_key/
2. Create `pipeline/.env` (gitignored — never commit keys in `.env.example`) with only the 32-character hex key:
   ```env
   FIRMS_MAP_KEY=your_32_character_hex_key
   ```
3. Download detections, wind context, and rebuild `web/public/data/`:
   ```bash
   .venv\Scripts\python regions.py --countries CO,AR
   .venv\Scripts\python download_firms.py --countries CO,AR --start 2000-11-01 --end 2026-11-13
   .venv\Scripts\python wind.py --countries CO,AR --start 2001 --end 2025
   .venv\Scripts\python process.py
   ```

---

## Published coverage & roadmap

- **Default HD focus (`web/public/data/`):** Colombia (`CO` national + 33 Admin-1 departments + `DEMO-SNSM` Sierra Nevada de Santa Marta, Nov 2000 – Nov 2026) with 0.1° mosaics, FRP power law, FSI severity clusters, ENSO/ONI, wind vectors, SARIMA forecasts, and true 375 m sensor pixels.
- **Global on-demand harmonization (`/api/global/[...path]`):** Search, filter, rank, or compare 245+ countries, 4,000+ states/provinces, and continents worldwide (including Argentina / La Rioja) backed by the open Apache 2.0 Fire Harmony monthly dataset (built from NASA FIRMS).
- **Pipeline generalization:** `pipeline/regions.py` supports any ISO-2 country list or `--countries ALL` directly from Natural Earth Admin-1 geometries.
- **Future work:** H3 resolution 5–6 hexagonal grids, independent burned-area cross-checks (ESA Fire_cci / MCD64A1), spatial ML risk models with vegetation/moisture covariates (LightGBM + SHAP), and static PDF/poster deliverables.

---

## Data sources & attributions

| Dataset | Provider | Use in K-Fire | License |
| :--- | :--- | :--- | :--- |
| Active fire detections (`MCD14ML`, `VNP14IMG`, `VJ114IMG`) | NASA FIRMS (ESDIS) | Fire cell-days, FRP, sensor footprints | Free & open |
| Global Harmonized Fire Catalog (`areas.json`, `places.json`, `series`) | Fire Harmony / NASA FIRMS | Worldwide search, rankings & non-CO series | Apache 2.0 |
| Oceanic Niño Index (`ONI`) | NOAA Climate Prediction Center | ENSO phase strip & lag correlation | Public domain |
| Monthly 10 m wind (`WS10M`, `WD10M`) | NASA POWER (MERRA-2) | Monthly wind vector map layer | Free & open |
| Admin-1 boundaries | Natural Earth | Region polygons & place lookup | Public domain |
| Satellite basemap | Sentinel-2 cloudless by EOX | Natural-color Earth imagery | CC BY-NC-SA 4.0 |
| Vector boundaries & labels | OpenFreeMap / OpenStreetMap | Borders and EN/ES place labels | ODbL |
| Deep Star Maps (Tycho-2 & Hipparcos) | NASA/Goddard SVS | Orbital celestial backdrop | Public domain |

> *We acknowledge the use of data and/or imagery from NASA's Fire Information for Resource Management System (FIRMS) (https://earthdata.nasa.gov/firms), part of NASA's Earth Science Data and Information System (ESDIS).*

## License

Code in this repository is licensed under the **Apache License 2.0** (see `LICENSE`). Third-party datasets retain their respective open licenses listed above.

## AI Usage

AI coding assistants were used to help write and refactor code and documentation. The harmonization methodology, mathematical formulation, and statistical validation were defined and reviewed by the team. Every figure shown in the application comes directly from running this pipeline on public NASA and NOAA data.
