/**
 * The "If I save more or less" curve agrees with steps 4 and 5 of the same
 * page: take the curve's monthly saving at the plan's own retirement age, run
 * the real engine with that saving, and the engine's Have (its projected
 * balance at retirement) meets its Need (the required balance).
 *
 * Tolerance: one part in a billion of the Need. The engine's balance at
 * retirement is not a Monte Carlo median: the saving years are projected
 * deterministically, and the simulated runs start only at retirement. The
 * curve calls the engine's own projection, so the two can differ only by
 * floating-point rounding (measured near one part in 10^14). A gap larger
 * than a billionth means the curve and the engine use different rules.
 */

import { describe, expect, it } from 'vitest';
import {
  calculateRetirementAnalysis,
  type RetirementInputs,
} from '@/lib/calculations/retirement';
import { yearStartShareOf } from '@/lib/calculations/contributionSchedule';
import { requiredSavingsCurve } from '@/lib/calculations/savingsRate';
import { RETIREMENT_CALCULATOR } from '@/lib/calculators/retirement/definition';
import { engineInputsFor } from '@/lib/calculators/runtime';
import { normalizeProfile } from '@/lib/profile/defaults';
import { ownerYearStartRaw } from '@/test/factories/accountsFixtures';

const REL_TOL = 1e-9;

/** The page's example: 30, $25,000 saved, $1,220 a month of $104,000 pay, retire at 65 on $41,000 to 90. */
const EXAMPLE: RetirementInputs = {
  startingAge: 30,
  retirementAge: 65,
  lifeExpectancy: 90,
  targetIncome: 41000,
  startingBalance: 25000,
  currentIncome: 104000,
  incomeAmount: 4000,
  incomePeriod: 'biweekly',
  monthlySavings: 1220,
  yearStartSavings: 0,
  necessaryMonthlyExpenses: 3000,
  accumulationReturn: 0.08,
  retirementReturn: 0.06,
  inflationRate: 0.03,
  socialSecurityAge: 67,
  socialSecurityBenefit: 40359,
  healthcareCostMultiplier: 1,
  volatility: 0.15,
  filingStatus: 'single',
  state: 'CA',
  riskProfile: 'tdf',
  effectiveTaxRate: null,
  estimatedAnnualHealthcareCost: null,
};

/** The curve's point at the plan's own age, and the engine run with that saving. */
function agreement(inputs: RetirementInputs) {
  const share = yearStartShareOf(inputs.monthlySavings, inputs.yearStartSavings);
  const point = requiredSavingsCurve({ ...inputs, yearStartShare: share }).find(
    (p) => p.retirementAge === inputs.retirementAge
  );
  if (!point) throw new Error(`no curve point at ${inputs.retirementAge}`);
  const saving = point.requiredMonthlySavings;
  const { trace } = calculateRetirementAnalysis({
    ...inputs,
    monthlySavings: saving,
    // The same share of the yearly total at the start of the year.
    yearStartSavings: 12 * saving * share,
  });
  return { point, need: trace.requiredBalance, have: trace.projectedBalance };
}

function expectHaveMeetsNeed(inputs: RetirementInputs) {
  const { point, need, have } = agreement(inputs);
  expect(point.requiredBalance).toBe(need);
  expect(Math.abs(have - need) / need).toBeLessThanOrEqual(REL_TOL);
  return point;
}

describe('the savings-rate curve agrees with the engine at the plan\'s own retirement age', () => {
  it('the page example (target-date fund): 1,164.28 a month, 13.4% of pay, reaches the 2,884,209 Need', () => {
    // Before the fix the curve read about 306 a month (3.5%, "needs about 4%"),
    // while 1,220 a month (14.1%) only just covers the Need.
    const point = expectHaveMeetsNeed(EXAMPLE);
    expect(point.requiredMonthlySavings).toBeCloseTo(1164.28, 2);
    expect(point.requiredSavingsRate).toBeCloseTo(13.434, 3);
    // In today's dollars the Need is 41,000 / 4% = 1,025,000, as step 4 shows.
    expect(point.requiredBalance / Math.pow(1.03, 35)).toBeCloseTo(1025000, 4);
  });

  it('the same plan on a custom 8% return: 1,173.63 a month', () => {
    const point = expectHaveMeetsNeed({ ...EXAMPLE, riskProfile: 'custom' });
    expect(point.requiredMonthlySavings).toBeCloseTo(1173.63, 2);
  });

  it('a target-date plan with part of the saving at each year start (the owner fixture)', () => {
    const inputs = engineInputsFor(RETIREMENT_CALCULATOR, normalizeProfile(ownerYearStartRaw()));
    expect(inputs.riskProfile).toBe('tdf');
    expect(inputs.yearStartSavings).toBe(7500);
    const point = expectHaveMeetsNeed(inputs);
    expect(point.requiredMonthlySavings).toBeCloseTo(194.54, 2);
  });

  it('a high starting balance: the curve says 0, and the engine with no saving already has the Need', () => {
    const inputs = { ...EXAMPLE, startingBalance: 400000 };
    const { point, need, have } = agreement(inputs);
    expect(point.requiredMonthlySavings).toBe(0);
    expect(point.requiredSavingsRate).toBe(0);
    expect(have).toBeGreaterThanOrEqual(need);
  });

  it('near the cap: 45 to 60 on $70,000, 8,039.84 a month, 92.8% of pay', () => {
    const inputs = {
      ...EXAMPLE,
      startingAge: 45,
      retirementAge: 60,
      targetIncome: 70000,
      monthlySavings: 200,
    };
    const point = expectHaveMeetsNeed(inputs);
    expect(point.requiredMonthlySavings).toBeCloseTo(8039.84, 2);
    expect(point.requiredSavingsRate).toBeCloseTo(92.767, 3);
  });

  it('past the cap the monthly figure still meets the Need; only the rate stops at 100%', () => {
    const inputs = { ...EXAMPLE, startingAge: 45, retirementAge: 55, targetIncome: 70000 };
    const point = expectHaveMeetsNeed(inputs);
    expect(point.requiredSavingsRate).toBe(100);
    expect(point.requiredMonthlySavings * 12).toBeGreaterThan(inputs.currentIncome);
  });
});
