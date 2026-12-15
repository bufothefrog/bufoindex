/**
 * Leverage engine inputs shared by the trace tests and the results-unchanged
 * test. `EXAMPLE` is the Marigold drawing's example: the default profile
 * ($500 a month for 40 years from $25,000, 2x, 500 paths, the fixed seed).
 * The other cases run few paths so the pinned results stay small.
 */

import {
  DEFAULT_DCA_COMPARISON_INPUTS,
  type DcaComparisonInputs,
} from '@/lib/calculations/leverageComparison';

export const EXAMPLE: DcaComparisonInputs = {
  ...DEFAULT_DCA_COMPARISON_INPUTS,
  monthlyContribution: 500,
  years: 40,
  startingBalance: 25_000,
  leverageRatio: 2,
};

const SMALL: DcaComparisonInputs = { ...EXAMPLE, years: 10, paths: 60 };

export const LEVERAGE_CASES: Readonly<Record<string, DcaComparisonInputs>> = {
  /** The drawing's figures, in full. */
  example: EXAMPLE,
  /** The engine's own defaults ($900 a month, 20 years, $5,000), 100 paths. */
  engineDefaults: { ...DEFAULT_DCA_COMPARISON_INPUTS, paths: 100 },
  /** 1x: no volatility drag, no financing; the funds differ only in fee. */
  leverage1: { ...SMALL, leverageRatio: 1 },
  /** 3x over 15 years, another seed. */
  leverage3: { ...SMALL, leverageRatio: 3, years: 15, seed: 7 },
  /** A ratio the chips do not offer. */
  leverage1point5: { ...SMALL, leverageRatio: 1.5, years: 8, paths: 80 },
  /** No monthly contribution: both timings hold only the starting balance. */
  noMonthly: { ...SMALL, monthlyContribution: 0, years: 5, paths: 50 },
  /** No starting balance, three years (36 months: whole year-start deposits). */
  noStart: { ...SMALL, startingBalance: 0, years: 3, paths: 40 },
  /** One year. */
  oneYear: { ...SMALL, years: 1, paths: 60 },
  /** 2.75 years = 33 months: the last year-start deposit is prorated to 9 months. */
  fractionalYears: { ...SMALL, years: 2.75, paths: 50 },
  /** Half a year: a single prorated year-start deposit. */
  halfYear: { ...SMALL, monthlyContribution: 100, startingBalance: 0, years: 0.5, paths: 30 },
  /** A negative mean return. */
  negativeReturn: { ...SMALL, indexMeanReturn: -0.05, paths: 60 },
  /** No volatility: every path is the same. */
  zeroVolatility: { ...SMALL, indexVolatility: 0, paths: 20 },
  /** A different path count and seed over 20 years. */
  otherSeedAndPaths: { ...EXAMPLE, years: 20, paths: 333, seed: 12345 },
  /** A single path. */
  singlePath: { ...SMALL, years: 4, paths: 1 },
};
