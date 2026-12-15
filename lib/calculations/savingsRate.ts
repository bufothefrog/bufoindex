/**
 * Required savings rate by retirement age: for each age from the later of
 * (starting age + 10) and 45 up to 70, the level monthly saving that brings
 * the balance at that age to the balance the retirement page's step 4 calls
 * "Need" for that age, and that saving as a share of the current income.
 *
 * Every amount is in the engine's own nominal dollars, the basis step 4's
 * Need and Have are computed in:
 *
 * - Need at age A: the target income inflated to A at the plan's inflation
 *   rate, over the 4% guideline (as calculateRetirementAnalysis builds it).
 *   Like step 4 it leaves out Social Security and healthcare.
 * - Have at age A: calculateProjectedBalance from lib/calculations/retirement
 *   with A as the retirement age, so the curve grows the balance exactly as
 *   the engine does: the custom accumulation return, or on a target-date plan
 *   each year's glide-path return for that year's age; no fees; contributions
 *   flat in nominal dollars, a share of each year's total at the start of the
 *   year (lib/calculations/contributionSchedule.ts).
 *
 * The projection is linear in the monthly saving, so the balance at A is
 * (growth of today's balance) + saving x (growth of 1 a month), and the
 * saving is (Need - growth of today's balance) / (growth of 1 a month).
 * The engine's accumulation is deterministic (its Monte Carlo runs only over
 * the spending years), so running the engine with that saving gives a Have
 * equal to the Need up to floating-point rounding.
 *
 * The retirement calculator's SavingsRateChart plots this series.
 */

import {
  calculateProjectedBalance,
  calculateRequiredBalance,
  calculateTDFReturnForAge,
  type RetirementInputs,
} from './retirement';

/** The inputs the curve reads. */
export type SavingsRateInputs = Pick<
  RetirementInputs,
  | 'startingAge'
  | 'targetIncome'
  | 'startingBalance'
  | 'accumulationReturn'
  | 'currentIncome'
  | 'inflationRate'
  | 'riskProfile'
> & {
  /** 0..1, default 0: share of the yearly total landing at the start of the year. */
  yearStartShare?: number;
};

export interface SavingsRatePoint {
  retirementAge: number;
  /** Required annual contribution over current income, in percent, capped at 100. */
  requiredSavingsRate: number;
  /** Level monthly contribution from today until this retirement age (flat in nominal dollars, as the engine holds savings). */
  requiredMonthlySavings: number;
  /** retirementAge - startingAge. */
  years: number;
  /** The target income inflated to this age: targetIncome x (1 + inflation)^years. */
  inflatedTargetIncome: number;
  /** The Need at this age: inflatedTargetIncome / 4%, nominal. */
  requiredBalance: number;
  /** Today's balance grown to this age, nominal. */
  startingBalanceGrowth: number;
  /** What 1 a month saved from today (on the same schedule) grows to by this age. */
  growthPerMonthlyDollar: number;
  /** The yearly return of the first and the last saving year (equal on a custom plan). */
  firstReturn: number;
  lastReturn: number;
}

/** The curve starts no sooner than this many years from the starting age... */
const MIN_YEARS_TO_RETIREMENT = 10;
/** ...and no earlier than this age. */
const EARLIEST_RETIREMENT_AGE = 45;
/** The last retirement age on the curve. */
const LATEST_RETIREMENT_AGE = 70;

/**
 * One point per whole retirement age. Empty when the starting age leaves no
 * age up to 70 that is at least ten years out.
 */
export function requiredSavingsCurve(inputs: SavingsRateInputs): SavingsRatePoint[] {
  const data: SavingsRatePoint[] = [];

  const minAge = Math.max(inputs.startingAge + MIN_YEARS_TO_RETIREMENT, EARLIEST_RETIREMENT_AGE);
  const yearStartShare = Math.min(1, Math.max(0, inputs.yearStartShare ?? 0)) || 0;
  const returnAt = (age: number) =>
    inputs.riskProfile === 'tdf' ? calculateTDFReturnForAge(age) : inputs.accumulationReturn;

  for (let retirementAge = minAge; retirementAge <= LATEST_RETIREMENT_AGE; retirementAge++) {
    const years = retirementAge - inputs.startingAge;

    // Need, as calculateRetirementAnalysis builds it for this retirement age.
    const inflatedTargetIncome = inputs.targetIncome * Math.pow(1 + inputs.inflationRate, years);
    const requiredBalance = calculateRequiredBalance(inflatedTargetIncome);

    // Have = the engine's projection, split into its two linear parts.
    const accumulation = {
      startingAge: inputs.startingAge,
      retirementAge,
      accumulationReturn: inputs.accumulationReturn,
      riskProfile: inputs.riskProfile,
    };
    const startingBalanceGrowth = calculateProjectedBalance({
      ...accumulation,
      startingBalance: inputs.startingBalance,
      monthlySavings: 0,
      yearStartSavings: 0,
    });
    const growthPerMonthlyDollar = calculateProjectedBalance({
      ...accumulation,
      startingBalance: 0,
      monthlySavings: 1,
      yearStartSavings: 12 * yearStartShare,
    });

    const additionalNeeded = requiredBalance - startingBalanceGrowth;
    // The starting balance alone gets there: nothing more is needed.
    const requiredMonthlySavings = additionalNeeded > 0 ? additionalNeeded / growthPerMonthlyDollar : 0;
    const requiredSavingsRate =
      requiredMonthlySavings > 0 ? Math.min(1, (requiredMonthlySavings * 12) / inputs.currentIncome) : 0;

    data.push({
      retirementAge,
      requiredSavingsRate: requiredSavingsRate * 100,
      requiredMonthlySavings,
      years,
      inflatedTargetIncome,
      requiredBalance,
      startingBalanceGrowth,
      growthPerMonthlyDollar,
      firstReturn: returnAt(inputs.startingAge),
      lastReturn: returnAt(retirementAge - 1),
    });
  }

  return data;
}
