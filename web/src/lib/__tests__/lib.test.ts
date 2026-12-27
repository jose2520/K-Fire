import assert from "node:assert/strict";
import test from "node:test";
import { classifyZ, footprintRing, normMonthly, phaseFromOni } from "../contract";
import { monthlyToCsv } from "../csv";
import { computeClimatology, computeGlobalEnso, convertGlobalSeries, countryFlag, iso2Of } from "../global";
import { anomaly, displayValue, metricValue, peakMonth, percentileRank, recordYear, yearTotals } from "../series";
import type { MonthlyRow, OniRow } from "../types";

const sampleRows: MonthlyRow[] = [
  { year: 2003, month: 2, raw_modis: 100, raw_viirs: null, harmonized: 400, harmonized_p5: 350, harmonized_p95: 450, source: "MODIS_AQUA", factor: 4.0, regime: "R2", frp_raw_modis: 1200, frp_raw_viirs: null, frp_harmonized: 3100, z: -0.2, z_class: "normal" },
  { year: 2004, month: 2, raw_modis: 120, raw_viirs: null, harmonized: 500, harmonized_p5: 440, harmonized_p95: 560, source: "MODIS_AQUA", factor: 4.1, regime: "R2", frp_raw_modis: 1500, frp_raw_viirs: null, frp_harmonized: 3600, z: 0.4, z_class: "normal" },
  { year: 2016, month: 2, raw_modis: 300, raw_viirs: 1300, harmonized: 1250, harmonized_p5: 1180, harmonized_p95: 1320, source: "VIIRS_SNPP", factor: 1.0, regime: "R3", frp_raw_modis: 3200, frp_raw_viirs: 8900, frp_harmonized: 8900, z: 2.3, z_class: "critical" },
  { year: 2016, month: 3, raw_modis: null, raw_viirs: null, harmonized: null, harmonized_p5: null, harmonized_p95: null, source: null, factor: null, regime: null },
];

test("series: displayValue distinguishes raw MODIS/VIIRS seam from harmonized", () => {
  assert.equal(displayValue(sampleRows[0], "raw"), 100);
  assert.equal(displayValue(sampleRows[0], "harmonized"), 400);
  assert.equal(displayValue(sampleRows[2], "raw"), 1300);
  assert.equal(displayValue(sampleRows[2], "harmonized"), 1250);
  assert.equal(displayValue(sampleRows[3], "harmonized"), null);
});

test("series: anomaly, percentile, peakMonth, yearTotals, recordYear, metricValue", () => {
  assert.equal(percentileRank(500, [400, 500, 1250]), 50);
  const clim = computeClimatology(sampleRows);
  assert.equal(peakMonth(clim), 2);
  const an = anomaly(sampleRows, clim, 2016, 2);
  assert.equal(an.value, 1250);
  assert.equal(an.median, 500);
  assert.equal(an.diff, 750);
  assert.equal(metricValue(sampleRows[2], "anomaly", "raw"), 2.3);
  assert.equal(metricValue(sampleRows[0], "frp", "raw"), 1200);
  assert.equal(metricValue(sampleRows[0], "frp", "harmonized"), 3100);
  const totals = yearTotals(sampleRows, [2003, 2004, 2016], "harmonized");
  assert.equal(recordYear(totals)?.year, 2016);
});

test("contract: classifyZ, phaseFromOni, normMonthly, footprintRing", () => {
  assert.equal(classifyZ(-0.6), "below");
  assert.equal(classifyZ(0.2), "normal");
  assert.equal(classifyZ(1.5), "moderate");
  assert.equal(classifyZ(2.4), "critical");
  assert.equal(phaseFromOni(0.8), "el_nino");
  assert.equal(phaseFromOni(-0.9), "la_nina");
  assert.equal(phaseFromOni(0.1), "neutral");
  const normed = normMonthly([{ year: 2020, month: 1, raw_modis: 10, raw_viirs: 40, harmonized: 40, harmonized_p5: 38, harmonized_p95: 42, source: "VIIRS", factor: 1, regime: "R3", hfai: 1.4 }]);
  assert.equal(normed[0].z, 1.4);
  assert.equal(normed[0].z_class, "moderate");
  const ring = footprintRing({ lon: -74, lat: 4, sensor: "VIIRS", sat: "S-NPP", date: "2025-02-01", dn: "D", scan_km: 0.375, track_km: 0.375, frp: 15, conf: "n" });
  assert.equal(ring.length, 5);
  assert.deepEqual(ring[0], ring[4]);
});

test("csv: exports all 15 columns and leaves nulls empty (never 0)", () => {
  const csv = monthlyToCsv("CO-VID", sampleRows);
  const lines = csv.trim().split("\n");
  assert.equal(lines.length, 5);
  assert.match(lines[0], /frp_raw_modis,frp_raw_viirs,frp_harmonized,z,z_class/);
  // Row with null values (2016-03) must leave numeric cells blank
  assert.ok(lines[4].startsWith("CO-VID,2016,3,,,,,,,,,,,,"));
});

test("global: ISO flags and global series conversion preserve missing months and compute HFAI z", () => {
  assert.equal(iso2Of("COL"), "CO");
  assert.equal(iso2Of("BRA"), "BR");
  assert.equal(countryFlag("CO"), "🇨🇴");
  assert.equal(countryFlag("WORLD"), "🌍");

  const ym: number[] = [];
  const h: (number | null)[] = [];
  const modis: (number | null)[] = [];
  const zeros: number[] = [];
  const src: number[] = [];
  for (let y = 2003; y <= 2022; y++) {
    ym.push(y * 100 + 8);
    h.push(y === 2020 ? 5000 : 500 + (y - 2003) * 10);
    modis.push(100);
    zeros.push(100);
    src.push(y < 2012 ? 1 : 0);
  }
  // Add an unknown month (src = 3)
  ym.push(202611);
  h.push(0);
  modis.push(0);
  zeros.push(0);
  src.push(3);

  const rows = convertGlobalSeries({ kind: "country", id: "BRA", ym, h, modis, t: zeros, a: zeros, s: zeros, n: zeros, j: zeros, src });
  assert.equal(rows.length, 21);
  const spike = rows.find((r) => r.year === 2020 && r.month === 8);
  assert.ok(spike && spike.z != null && spike.z > 2.0);
  assert.equal(spike?.z_class, "critical");
  const missing = rows.find((r) => r.year === 2026 && r.month === 11);
  assert.equal(missing?.harmonized, null);
  assert.equal(missing?.z, null);
});

test("global: computeGlobalEnso recovers lag, positive correlation, and phase means", () => {
  const oni: OniRow[] = [];
  const monthly: MonthlyRow[] = [];
  for (let i = 0; i < 60; i++) {
    const year = 2015 + Math.floor(i / 12);
    const month = (i % 12) + 1;
    const val = Math.sin(i / 4) * 1.6;
    oni.push({ year, month, oni: val, phase: phaseFromOni(val) });
  }
  // Fire anomaly tracks ONI led by 2 months.
  for (let i = 2; i < 60; i++) {
    const year = 2015 + Math.floor(i / 12);
    const month = (i % 12) + 1;
    const z = (oni[i - 2].oni ?? 0) * 0.9;
    monthly.push({
      year,
      month,
      raw_modis: 10,
      raw_viirs: 40,
      harmonized: 40,
      harmonized_p5: null,
      harmonized_p95: null,
      source: "VIIRS",
      factor: 1,
      regime: "R3",
      z,
      z_class: classifyZ(z),
    });
  }
  const enso = computeGlobalEnso(monthly, oni);
  assert.ok(enso);
  assert.equal(enso.best_lag, 2);
  assert.ok((enso.r ?? 0) > 0.95);
  assert.ok((enso.p ?? 1) < 0.001);
  assert.ok((enso.mean_z_el_nino ?? 0) > (enso.mean_z_la_nina ?? 0));
});
