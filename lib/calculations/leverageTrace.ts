/**
 * The leverage comparison engine's trace: the numbers one run of
 * simulateDcaComparison (leverageComparison.ts) used, recorded where the
 * engine computes them, so a page can print the math without recomputing it.
 * Raw floats, no rounding, no text. Plain data that survives structured clone
 * (it crosses the worker boundary). Rates are decimals (0.045 = 4.5%).
 *
 * Dollar bases. Money paid in (contributions, the starting balance) is as
 * entered. Balances are nominal dollars at the month they are dated to:
 * ending balances at month `months`, series points at their `month`. The
 * engine has no inflation input; a page converts for display only.
 *
 * "Typical" on the page is the median across paths (p50).
 */

import type { PathStats } from './leverageComparison';

/** What goes in, as the engine used it (negative inputs floored at 0). */
export interface LeverageTraceContributions {
  /** Balance invested at month 0 in all four streams. */
  startingBalance: number;
  /** Added at the start of every month in the monthly streams. */
  monthly: number;
  /** 12 x monthly: added at the start of each year in the start-of-year streams. */
  yearly: number;
  /** monthly x months. */
  monthlyTotal: number;
  /** startingBalance + monthlyTotal (result.totalContributed); the same for both timings. */
  total: number;
  /** Start-of-year deposits made: one per started year (ceil(months / 12)); 0 when yearly is 0. */
  yearStartDeposits: number;
  /** Months the last year covers, 1..12; under 12 the last deposit is prorated. */
  lastYearMonths: number;
  /** The last start-of-year deposit: yearly x lastYearMonths / 12. */
  lastYearStartDeposit: number;
}

/** The monthly model's parameters, as the engine used them. */
export interface LeverageTraceModel {
  /** Expected annual simple return of the index (input). */
  meanReturn: number;
  /** Annual volatility sigma of the index (input, floored at 0). */
  volatility: number;
  /** sigma / sqrt(12): the spread of the monthly index log return z. */
  sigmaMonthly: number;
  /** (ln(1 + meanReturn) - sigma^2 / 2) / 12: the mean of z. */
  driftMonthly: number;
  /** indexExpenseRatio / 12, taken off z each month for the index fund. */
  indexCostMonthly: number;
  /** ((L - L^2) / 2) sigma^2 / 12: the leveraged fund's volatility drag a month (0 or negative for L >= 1). */
  leveragedVolatilityMonthly: number;
  /** ((L - 1) financingRate + expenseRatio) / 12, taken off each month. */
  leveragedCostMonthly: number;
  /** leveragedVolatilityMonthly - leveragedCostMonthly: the leveraged log return is L z plus this. */
  leveragedFixedMonthly: number;
  financingRate: number;
  /** The leveraged fund's expense ratio. */
  expenseRatio: number;
  indexExpenseRatio: number;
}

/** The leveraged fund's annual drag against L times the index (result.annualDragEstimate is `total`). */
export interface LeverageTraceDrag {
  /** (L^2 - L) / 2 x sigma^2. */
  volatility: number;
  /** (L - 1) x financingRate. */
  financing: number;
  /** The leveraged fund's expense ratio. */
  expenseRatio: number;
  /** volatility + financing + expenseRatio. */
  total: number;
}

/** Paths where the leveraged fund ends below the index fund under one timing. */
export interface LeverageTraceBehind {
  count: number;
  /** count / paths (result.probLeveragedBehindDca or ...YearStart). */
  share: number;
}

/** Leveraged median minus index median at month `months`, nominal. */
export interface LeverageTraceGap {
  /** result.dcaEffect.dcaGap or .yearStartGap. */
  gap: number;
  /** gap / the index median; null when that median is not positive. */
  relative: number | null;
}

/** One fund's median maximum drawdown across paths. */
export interface LeverageTraceDrawdown {
  /** Fraction 0..1 (result.medianMaxDrawdown). */
  median: number;
  /** 1 / (1 - median) - 1: the gain that gets back to the prior peak; null for a 100% fall. */
  recoveryGain: number | null;
}

/** The monthly-contribution balances across paths at one month, nominal at that month. */
export interface LeverageTracePoint {
  month: number;
  /** month / 12. */
  years: number;
  indexMedian: number;
  leveragedMedian: number;
  /** The leveraged balance 1 path in 10 ends below (10th percentile). */
  leveragedP10: number;
}

export interface LeverageTrace {
  /** Whole months simulated (horizonMonths(years)). */
  months: number;
  /** months / 12: the horizon the ending balances are dated to. */
  years: number;
  leverageRatio: number;
  paths: number;
  seed: number;
  contributions: LeverageTraceContributions;
  model: LeverageTraceModel;
  drag: LeverageTraceDrag;
  /** Ending balances at month `months`, nominal (the same objects' values as result.index / result.leveraged). */
  index: { dca: PathStats; yearStart: PathStats };
  leveraged: { dca: PathStats; yearStart: PathStats };
  behind: { dca: LeverageTraceBehind; yearStart: LeverageTraceBehind };
  gaps: { dca: LeverageTraceGap; yearStart: LeverageTraceGap };
  drawdown: { index: LeverageTraceDrawdown; leveraged: LeverageTraceDrawdown };
  /** Median across paths of the months the leveraged monthly balance ended below the index one, out of `months`. */
  monthsBehind: { median: number; months: number };
  /**
   * The chart's series from result.medianPath: every 12th month from 0 plus
   * the last month when the horizon is two years or more, every month below that.
   */
  series: LeverageTracePoint[];
  /** The series point at month `months` (the chart's key points). */
  end: LeverageTracePoint;
}

/** The gain that recovers a fractional drawdown; null for a total loss. */
export function recoveryGainOf(drawdown: number): number | null {
  return drawdown < 1 ? 1 / (1 - drawdown) - 1 : null;
}

/** A gap with its share of the base; relative is null when the base is not positive. */
export function gapOf(gap: number, base: number): LeverageTraceGap {
  return { gap, relative: base > 0 ? gap / base : null };
}

/** The months the chart samples: see LeverageTrace.series. */
export function seriesMonths(months: number): number[] {
  const step = months >= 24 ? 12 : 1;
  const picked: number[] = [];
  for (let m = 0; m <= months; m += step) picked.push(m);
  if (picked[picked.length - 1] !== months) picked.push(months);
  return picked;
}
