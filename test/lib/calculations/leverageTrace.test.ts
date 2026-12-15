/**
 * The leverage trace (lib/calculations/leverageTrace.ts): what one run of
 * simulateDcaComparison used, checked against hand-computed values and
 * against the result fields it repeats.
 */

import { describe, expect, it } from 'vitest';
import {
  annualDragParts,
  estimateAnnualDrag,
  simulateDcaComparison,
  type DcaComparisonResult,
} from '@/lib/calculations/leverageComparison';
import { gapOf, recoveryGainOf, seriesMonths } from '@/lib/calculations/leverageTrace';
import { EXAMPLE, LEVERAGE_CASES } from './fixtures/leverageCases';

const example = simulateDcaComparison(EXAMPLE);

describe('the drawing example (default profile, 2x, 40 years)', () => {
  const t = example.trace;

  it('records the horizon, paths and seed', () => {
    expect(t.months).toBe(480);
    expect(t.years).toBe(40);
    expect(t.leverageRatio).toBe(2);
    expect(t.paths).toBe(500);
    expect(t.seed).toBe(20260812);
  });

  it('records what goes in: 25,000 + 500 x 480 = 265,000, and 40 start-of-year deposits of 6,000', () => {
    expect(t.contributions).toEqual({
      startingBalance: 25_000,
      monthly: 500,
      yearly: 6000,
      monthlyTotal: 240_000,
      total: 265_000,
      yearStartDeposits: 40,
      lastYearMonths: 12,
      lastYearStartDeposit: 6000,
    });
  });

  it('records the monthly model: sigma_m = 16% / sqrt(12), drift (ln 1.1 - 0.16^2 / 2) / 12', () => {
    const m = t.model;
    expect(m.meanReturn).toBe(0.1);
    expect(m.volatility).toBe(0.16);
    expect(m.sigmaMonthly).toBeCloseTo(0.0461880215, 10);
    // ln(1.1) = 0.0953101798; minus 0.0128 = 0.0825101798; / 12.
    expect(m.driftMonthly).toBeCloseTo(0.00687584832, 10);
    expect(m.indexCostMonthly).toBeCloseTo(0.000025, 12);
    // ((2 - 4) / 2) x 0.0256 / 12 = -0.0256 / 12.
    expect(m.leveragedVolatilityMonthly).toBeCloseTo(-0.00213333333, 10);
    // (4.5% + 0.89%) / 12 = 0.0539 / 12.
    expect(m.leveragedCostMonthly).toBeCloseTo(0.00449166667, 10);
    expect(m.leveragedFixedMonthly).toBeCloseTo(-0.006625, 10);
    expect(m.financingRate).toBe(0.045);
    expect(m.expenseRatio).toBe(0.0089);
    expect(m.indexExpenseRatio).toBe(0.0003);
  });

  it('records the drag parts: 2.56% + 4.50% + 0.89% = 7.95%', () => {
    expect(t.drag.volatility).toBeCloseTo(0.0256, 12);
    expect(t.drag.financing).toBeCloseTo(0.045, 12);
    expect(t.drag.expenseRatio).toBe(0.0089);
    expect(t.drag.total).toBeCloseTo(0.0795, 12);
    expect(t.drag.total).toBe(example.annualDragEstimate);
  });

  it('counts the paths behind: 202 of 500 under both timings', () => {
    expect(t.behind.dca).toEqual({ count: 202, share: 0.404 });
    expect(t.behind.yearStart).toEqual({ count: 202, share: 0.404 });
  });

  it('records the medians, gaps and relative gaps', () => {
    expect(t.index.dca.p50).toBeCloseTo(2_533_597.6, 1);
    expect(t.leveraged.dca.p50).toBeCloseTo(3_008_809.28, 1);
    expect(t.gaps.dca.gap).toBeCloseTo(475_211.68, 1);
    // 475,211.68 / 2,533,597.60.
    expect(t.gaps.dca.relative).toBeCloseTo(0.187564, 5);
    expect(t.gaps.yearStart.gap).toBeCloseTo(500_979.56, 1);
    expect(t.gaps.yearStart.relative).toBeCloseTo(500_979.5646795947 / 2_595_327.256646754, 12);
  });

  it('records the drawdowns and the gain each needs: 1 / (1 - d) - 1', () => {
    expect(t.drawdown.index.median).toBeCloseTo(0.3867, 4);
    expect(t.drawdown.leveraged.median).toBeCloseTo(0.7353, 4);
    // 1 / 0.61328945 - 1 and 1 / 0.26474728 - 1.
    expect(t.drawdown.index.recoveryGain).toBeCloseTo(0.630552, 5);
    expect(t.drawdown.leveraged.recoveryGain).toBeCloseTo(2.777186, 5);
  });

  it('records the median months behind out of 480', () => {
    expect(t.monthsBehind).toEqual({ median: 193.5, months: 480 });
  });

  it('samples the chart by year: 41 points, months 0, 12, ..., 480', () => {
    expect(t.series).toHaveLength(41);
    expect(t.series.map((p) => p.month)).toEqual(Array.from({ length: 41 }, (_, i) => 12 * i));
    expect(t.series[0]).toEqual({ month: 0, years: 0, indexMedian: 25_000, leveragedMedian: 25_000, leveragedP10: 25_000 });
    expect(t.series[10].years).toBe(10);
    expect(t.end).toEqual(t.series[40]);
  });

  it('puts the key points at the ending figures', () => {
    expect(t.end.month).toBe(480);
    expect(t.end.leveragedMedian).toBe(example.leveraged.dca.p50);
    expect(t.end.indexMedian).toBe(example.index.dca.p50);
    expect(t.end.leveragedP10).toBe(example.leveraged.dca.p10);
  });

  it('survives structured clone and JSON unchanged', () => {
    expect(structuredClone(t)).toEqual(t);
    expect(JSON.parse(JSON.stringify(t))).toEqual(t);
  });
});

/** Every figure the trace repeats equals the result field it came from. */
function expectAgrees(result: DcaComparisonResult) {
  const t = result.trace;
  expect(t.contributions.total).toBe(result.totalContributed);
  expect(t.index).toEqual(result.index);
  expect(t.leveraged).toEqual(result.leveraged);
  expect(t.behind.dca.share).toBe(result.probLeveragedBehindDca);
  expect(t.behind.yearStart.share).toBe(result.probLeveragedBehindYearStart);
  expect(t.behind.dca.count / t.paths).toBe(result.probLeveragedBehindDca);
  expect(t.behind.yearStart.count / t.paths).toBe(result.probLeveragedBehindYearStart);
  expect(t.gaps.dca.gap).toBe(result.dcaEffect.dcaGap);
  expect(t.gaps.yearStart.gap).toBe(result.dcaEffect.yearStartGap);
  expect(t.drawdown.index.median).toBe(result.medianMaxDrawdown.index);
  expect(t.drawdown.leveraged.median).toBe(result.medianMaxDrawdown.leveraged);
  expect(t.monthsBehind.median).toBe(result.medianMonthsBehind);
  expect(t.monthsBehind.months).toBe(result.medianPath.length - 1);
  expect(t.drag.total).toBe(result.annualDragEstimate);
  for (const point of t.series) {
    const row = result.medianPath[point.month];
    expect(point.indexMedian).toBe(row.indexDca);
    expect(point.leveragedMedian).toBe(row.leveragedDca);
    expect(point.leveragedP10).toBe(row.leveragedDcaP10);
  }
  expect(t.end.leveragedMedian).toBe(result.leveraged.dca.p50);
  expect(t.end.indexMedian).toBe(result.index.dca.p50);
  expect(t.end.leveragedP10).toBe(result.leveraged.dca.p10);
  // Both timings pay in the same total.
  const c = t.contributions;
  const yearStartTotal =
    c.yearStartDeposits > 0 ? c.startingBalance + (c.yearStartDeposits - 1) * c.yearly + c.lastYearStartDeposit : c.startingBalance;
  expect(yearStartTotal).toBeCloseTo(c.total, 6);
}

describe('the trace agrees with the result on every pinned case', () => {
  for (const [name, inputs] of Object.entries(LEVERAGE_CASES)) {
    it(name, () => expectAgrees(simulateDcaComparison(inputs)));
  }
});

describe('branches', () => {
  it('prorates the last start-of-year deposit over 33 months: 6,000 x 9 / 12 = 4,500', () => {
    const t = simulateDcaComparison(LEVERAGE_CASES.fractionalYears).trace;
    expect(t.months).toBe(33);
    expect(t.years).toBe(2.75);
    expect(t.contributions.yearStartDeposits).toBe(3);
    expect(t.contributions.lastYearMonths).toBe(9);
    expect(t.contributions.lastYearStartDeposit).toBe(4500);
    expect(t.contributions.total).toBe(25_000 + 500 * 33);
    expect(t.series.map((p) => p.month)).toEqual([0, 12, 24, 33]);
  });

  it('samples every month below two years (half a year: months 0 to 6)', () => {
    const t = simulateDcaComparison(LEVERAGE_CASES.halfYear).trace;
    expect(t.months).toBe(6);
    expect(t.contributions).toMatchObject({ yearly: 1200, yearStartDeposits: 1, lastYearMonths: 6, lastYearStartDeposit: 600 });
    expect(t.series.map((p) => p.month)).toEqual([0, 1, 2, 3, 4, 5, 6]);
    expect(t.series[0].indexMedian).toBe(0);
  });

  it('makes no start-of-year deposits without a monthly contribution; both timings then agree', () => {
    const t = simulateDcaComparison(LEVERAGE_CASES.noMonthly).trace;
    expect(t.contributions).toMatchObject({ monthly: 0, yearly: 0, monthlyTotal: 0, total: 25_000, yearStartDeposits: 0, lastYearStartDeposit: 0 });
    expect(t.gaps.yearStart).toEqual(t.gaps.dca);
    expect(t.behind.yearStart).toEqual(t.behind.dca);
  });

  it('at 1x charges only the fee: drag 0 + 0 + 0.89%', () => {
    const t = simulateDcaComparison(LEVERAGE_CASES.leverage1).trace;
    expect(t.drag).toEqual({ volatility: 0, financing: 0, expenseRatio: 0.0089, total: 0.0089 });
    expect(t.model.leveragedVolatilityMonthly).toBe(0);
    expect(t.model.leveragedFixedMonthly).toBeCloseTo(-0.0089 / 12, 14);
  });

  it('at 3x: (9 - 3) / 2 x 0.0256 = 7.68% drag, 2 x 4.5% financing', () => {
    const t = simulateDcaComparison(LEVERAGE_CASES.leverage3).trace;
    expect(t.drag.volatility).toBeCloseTo(0.0768, 12);
    expect(t.drag.financing).toBeCloseTo(0.09, 12);
    expect(t.drag.total).toBeCloseTo(0.0768 + 0.09 + 0.0089, 12);
    expect(t.seed).toBe(7);
  });

  it('at 1.5x: (2.25 - 1.5) / 2 x 0.0256 = 0.96% drag', () => {
    const t = simulateDcaComparison(LEVERAGE_CASES.leverage1point5).trace;
    expect(t.drag.volatility).toBeCloseTo(0.0096, 12);
    expect(t.drag.financing).toBeCloseTo(0.0225, 12);
  });

  it('with no volatility every path is the same and the closed form holds', () => {
    const t = simulateDcaComparison(LEVERAGE_CASES.zeroVolatility).trace;
    expect(t.model.sigmaMonthly).toBe(0);
    expect(t.drag.volatility).toBe(0);
    // Index fund: ln(1.1) / 12 - 0.0003 / 12 a month; 2x: 2 ln(1.1) / 12 - 0.0539 / 12, ahead every month.
    const gIndex = Math.log(1.1) / 12 - 0.0003 / 12;
    const gLev = (2 * Math.log(1.1)) / 12 - 0.0539 / 12;
    const grow = (g: number) => {
      let balance = 25_000;
      for (let m = 0; m < 120; m++) balance = (balance + 500) * Math.exp(g);
      return balance;
    };
    expect(t.index.dca.p10).toBeCloseTo(t.index.dca.p90, 6);
    expect(t.index.dca.p50).toBeCloseTo(grow(gIndex), 4);
    expect(t.leveraged.dca.p50).toBeCloseTo(grow(gLev), 4);
    expect(t.behind.dca.count).toBe(0);
    expect(t.monthsBehind.median).toBe(0);
    expect(t.drawdown.index).toEqual({ median: 0, recoveryGain: 0 });
  });

  it('a single path is its own median', () => {
    const r = simulateDcaComparison(LEVERAGE_CASES.singlePath);
    expect(r.trace.paths).toBe(1);
    expect([0, 1]).toContain(r.trace.behind.dca.count);
    expect(r.trace.end.leveragedP10).toBe(r.trace.end.leveragedMedian);
  });
});

describe('helpers', () => {
  it('recoveryGainOf: 0 -> 0, 50% -> 100%, 75% -> 300%, a total loss -> null', () => {
    expect(recoveryGainOf(0)).toBe(0);
    expect(recoveryGainOf(0.5)).toBe(1);
    expect(recoveryGainOf(0.75)).toBe(3);
    expect(recoveryGainOf(1)).toBeNull();
  });

  it('gapOf: a share of a positive base, null otherwise', () => {
    expect(gapOf(50, 200)).toEqual({ gap: 50, relative: 0.25 });
    expect(gapOf(-50, 200)).toEqual({ gap: -50, relative: -0.25 });
    expect(gapOf(0, 0)).toEqual({ gap: 0, relative: null });
  });

  it('seriesMonths: every month below 24, then every 12th plus the last', () => {
    expect(seriesMonths(1)).toEqual([0, 1]);
    expect(seriesMonths(23)).toHaveLength(24);
    expect(seriesMonths(24)).toEqual([0, 12, 24]);
    expect(seriesMonths(25)).toEqual([0, 12, 24, 25]);
  });

  it('annualDragParts sums to estimateAnnualDrag exactly', () => {
    for (const L of [1, 1.5, 2, 3]) {
      const parts = annualDragParts(L, 0.16, 0.045, 0.0089);
      expect(parts.total).toBe(estimateAnnualDrag(L, 0.16, 0.045, 0.0089));
      expect(parts.total).toBe(parts.volatility + parts.financing + parts.expenseRatio);
    }
  });
});
