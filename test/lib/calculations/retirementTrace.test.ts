/**
 * The retirement trace (lib/calculations/retirementTrace.ts) against figures
 * worked by hand, and against the result fields it sits beside: it must
 * carry what the engine used, never a second opinion.
 */

import { describe, expect, it } from 'vitest';
import {
  calculateEffectiveTaxRate,
  calculateInitialWithdrawalRate,
  calculateProjectedBalance,
  calculateRetirementAnalysis,
  runMonteCarloSimulation,
  SAVE_MORE_STEPS,
  type RetirementResults,
} from '@/lib/calculations/retirement';
import { EXAMPLE, RETIREMENT_CASES } from './fixtures/retirementCases';

const results: Record<string, RetirementResults> = Object.fromEntries(
  Object.entries(RETIREMENT_CASES).map(([name, inputs]) => [name, calculateRetirementAnalysis(inputs)])
);

describe('the drawing example (age 30, $25,000, $1,220 a month, retire 65, $41,000, plan to 90)', () => {
  const { trace } = results.example;

  it('years, target income and the required balance', () => {
    expect(trace.yearsSaving).toBe(35);
    expect(trace.yearsSpending).toBe(25);
    expect(trace.inflationFactor).toBeCloseTo(Math.pow(1.03, 35), 12);
    // 41,000 x 1.03^35 = 115,368.36; / 4% = 2,884,209.02.
    expect(trace.inflatedTargetIncome).toBeCloseTo(115368.3606, 3);
    expect(trace.withdrawalRate).toBe(0.04);
    expect(trace.requiredBalance).toBeCloseTo(2884209.0157, 3);
    // In today's dollars the need is exactly 41,000 / 4%.
    expect(trace.requiredBalance / trace.inflationFactor).toBeCloseTo(1_025_000, 6);
  });

  it('the projected balance on the glide path, the gap and the status', () => {
    expect(trace.projection.kind).toBe('tdf');
    expect(trace.projectedBalance).toBe(3002853.2741116933);
    expect(trace.projectedBalance / trace.inflationFactor).toBeCloseTo(1067164.2, 1);
    expect(trace.balanceGap).toBeCloseTo(3002853.2741 - 2884209.0157, 3);
    expect(trace.status).toBe('onTrack');
    if (trace.projection.kind !== 'tdf') throw new Error('tdf expected');
    // Age 30: 90% stocks at 10%, 10% bonds at 4% = 9.4%. Age 64: 42% stocks = 6.52%.
    expect(trace.projection.firstReturn).toBeCloseTo(0.094, 12);
    expect(trace.projection.lastReturn).toBeCloseTo(0.42 * 0.1 + 0.58 * 0.04, 12);
  });

  it('the initial withdrawal rate: 115,368 / 3,002,853 = 3.84%', () => {
    expect(trace.initialWithdrawal.numerator).toBeCloseTo(115368.3606, 3);
    expect(trace.initialWithdrawal.denominator).toBe(trace.projectedBalance);
    expect(trace.initialWithdrawal.rate).toBeCloseTo(0.038419579679, 10);
  });

  it('998 of 1,000 runs, with 25 spending years of return spread', () => {
    expect(trace.monteCarlo).toMatchObject({ runs: 1000, successes: 998, successProbability: 0.998 });
    expect(trace.monteCarlo.years).toHaveLength(25);
    expect(trace.monteCarlo.years[0].age).toBe(65);
    // Age 65 on the glide path: 40% stocks, 60% bonds.
    expect(trace.monteCarlo.years[0].meanReturn).toBeCloseTo(0.064, 12);
    expect(trace.monteCarlo.years[0].volatility).toBeCloseTo(Math.sqrt(0.072 ** 2 + 0.036 ** 2), 12);
  });

  it('the after-tax monthly withdrawal: 41,000 / 12 x (1 - 2,740 / 41,000)', () => {
    // Single, 2026: 41,000 - 16,100 = 24,900 taxable; 10% of 12,400 + 12% of 12,500 = 2,740.
    expect(trace.afterTax.annual).toBe(41000);
    expect(trace.afterTax.taxRateSource).toBe('brackets');
    expect(trace.afterTax.taxRate).toBeCloseTo(2740 / 41000, 12);
    expect(trace.afterTax.monthly).toBeCloseTo(3188.3333, 3);
  });

  it('Social Security at 62, 67 and 70: 70%, 100%, 124% of $40,359', () => {
    const ss = trace.socialSecurity;
    expect(ss).toMatchObject({ baseBenefit: 40359, claimingAge: 67, fullRetirementAge: 67, factor: 1, adjustedBenefit: 40359 });
    expect(ss.choices.map((c) => c.age)).toEqual([62, 67, 70]);
    expect(ss.choices[0].factor).toBeCloseTo(0.7, 12);
    expect(ss.choices[0].yearlyBenefit).toBeCloseTo(28251.3, 6);
    expect(ss.choices[1].yearlyBenefit).toBe(40359);
    expect(ss.choices[2].factor).toBeCloseTo(1.24, 12);
    expect(ss.choices[2].yearlyBenefit).toBeCloseTo(50045.16, 6);
  });

  it('healthcare from the model', () => {
    expect(trace.healthcare).toEqual({
      source: 'model',
      baseCost: 7500,
      multiplier: 1,
      inflationRate: 0.055,
      ageStepFrom: 65,
      ageStep: 0.02,
    });
  });

  it('the scenarios: what each changes and its own figures', () => {
    expect(trace.scenarios.map((s) => [s.id, s.kind, s.changes])).toEqual([
      ['current-plan-baseline', 'plan', []],
      ['small-improvement', 'save-more', ['retirementAge', 'monthlySavings']],
      ['conservative-buffer', 'spend-less', ['targetIncome']],
    ]);
    const [, more, less] = trace.scenarios;
    expect(more).toMatchObject({ retirementAge: 58, monthlySavings: 1720, targetIncome: 41000, requiredAtAge: 58, projectedAtAge: 65, yearsOfIncome: 32 });
    expect(more.monteCarlo).toMatchObject({ runs: 1000, successes: 883 });
    // 41,000 x 1.03^28 / 4%.
    expect(more.requiredBalance).toBeCloseTo((41000 * Math.pow(1.03, 28)) / 0.04, 4);
    expect(less).toMatchObject({ retirementAge: 65, monthlySavings: 1220, requiredAtAge: 65, projectedAtAge: 65 });
    expect(less.targetIncome).toBeCloseTo(36900, 9);
    expect(less.monteCarlo.successes).toBe(999);
    // 36,900 - 16,100 = 20,800: 1,240 + 12% of 8,400 = 2,248.
    expect(less.afterTax.taxRate).toBeCloseTo(2248 / 36900, 12);
    expect(less.afterTax.monthly).toBeCloseTo(2887.6667, 3);
  });

  it('the rows: start, 35 saving years, 25 spending years', () => {
    expect(trace.rows).toHaveLength(61);
    expect(trace.rows[0]).toEqual({
      age: 30, yearsFromNow: 0, phase: 'start', returnUsed: null, contribution: null, withdrawal: null, balance: 25000,
    });
    expect(trace.rows[1]).toMatchObject({ age: 31, phase: 'saving', contribution: 14640, withdrawal: null });
    expect(trace.rows[1].returnUsed).toBeCloseTo(0.094, 12);
    const first = trace.rows[36];
    expect(first).toMatchObject({ age: 66, phase: 'spending', yearsFromNow: 36, contribution: null });
    // The year from 65 to 66: 35 years of inflation, healthcare at the age-65 rate, no Social Security yet.
    expect(first.withdrawal?.incomeNeed).toBeCloseTo(41000 * Math.pow(1.03, 35), 6);
    expect(first.withdrawal?.healthcare).toBeCloseTo(7500 * Math.pow(1.055, 35), 6);
    expect(first.withdrawal?.socialSecurity).toBe(0);
    // The year from 67 to 68: Social Security inflated 37 years; healthcare 2 years past 65 (+4%).
    const ssYear = trace.rows[38];
    expect(ssYear.age).toBe(68);
    expect(ssYear.withdrawal?.socialSecurity).toBeCloseTo(40359 * Math.pow(1.03, 37), 6);
    expect(ssYear.withdrawal?.healthcare).toBeCloseTo(7500 * Math.pow(1.055, 37) * 1.04, 6);
    expect(trace.rows[37].withdrawal?.socialSecurity).toBe(0);
  });

  it('the key points: 65 and its balance, Social Security at 67, 90 and what is left', () => {
    expect(trace.keyPoints.retirement).toEqual({ age: 65, balance: 3002853.2741116933 });
    expect(trace.keyPoints.socialSecurityStartAge).toBe(67);
    expect(trace.keyPoints.end.age).toBe(90);
    expect(trace.keyPoints.end.balance / Math.pow(1.03, 60)).toBeCloseTo(1064710, -1);
    expect(trace.keyPoints.depletionAge).toBeNull();
  });
});

describe('the drawing example with Social Security left out (includeSocialSecurity false)', () => {
  const off = calculateRetirementAnalysis({ ...EXAMPLE, includeSocialSecurity: false });
  const { trace } = off;

  it('counts it when the input is absent or true, as before', () => {
    expect(results.example.trace.socialSecurity.included).toBe(true);
    expect(calculateRetirementAnalysis({ ...EXAMPLE, includeSocialSecurity: true }).trace).toEqual(results.example.trace);
  });

  it('offsets no withdrawal: every spending year is need + healthcare', () => {
    expect(trace.socialSecurity.included).toBe(false);
    const spending = trace.rows.filter((row) => row.phase === 'spending');
    expect(spending).toHaveLength(25);
    for (const row of spending) {
      expect(row.withdrawal?.socialSecurity).toBe(0);
      expect(row.withdrawal?.net).toBeCloseTo((row.withdrawal?.incomeNeed ?? 0) + (row.withdrawal?.healthcare ?? 0), 6);
    }
    // The year from 67 to 68 that counted 40,359 x 1.03^37 of Social Security now withdraws it all.
    expect(trace.rows[38].withdrawal?.net).toBeCloseTo(41000 * Math.pow(1.03, 37) + 7500 * Math.pow(1.055, 37) * 1.04, 6);
  });

  it('keeps the balances and the need, names no Social Security start, and fewer runs last: 272 of 1,000', () => {
    expect(trace.projectedBalance).toBe(results.example.trace.projectedBalance);
    expect(trace.requiredBalance).toBe(results.example.trace.requiredBalance);
    expect(trace.keyPoints.socialSecurityStartAge).toBeNull();
    expect(trace.monteCarlo).toMatchObject({ runs: 1000, successes: 272, successProbability: 0.272 });
    // The benefits still print, for the page's claiming-age chips.
    expect(trace.socialSecurity.adjustedBenefit).toBe(results.example.trace.socialSecurity.adjustedBenefit);
  });
});

describe('a custom plan: the projection parts', () => {
  const { trace } = results.onTrackCustom;
  const inputs = RETIREMENT_CASES.onTrackCustom;

  it('starting balance growth plus contribution growth', () => {
    if (trace.projection.kind !== 'custom') throw new Error('custom expected');
    expect(trace.projection.accumulationReturn).toBe(0.08);
    expect(trace.projection.months).toBe(420);
    expect(trace.projection.startingBalanceGrowth).toBeCloseTo(40000 * Math.pow(1.08, 35), 6);
    // 1,100 at each month end, at i = 1.08^(1/12) - 1, for 420 months.
    const i = Math.pow(1.08, 1 / 12) - 1;
    expect(trace.projection.contributionGrowth).toBeCloseTo((1100 * (Math.pow(1 + i, 420) - 1)) / i, 6);
    expect(trace.projectedBalance).toBe(trace.projection.startingBalanceGrowth + trace.projection.contributionGrowth);
    expect(trace.projectedBalance).toBe(calculateProjectedBalance(inputs));
  });

  it('the own healthcare figure; returns at the fixed rates', () => {
    expect(trace.healthcare).toMatchObject({ source: 'own', baseCost: 9000 });
    expect(trace.rows[1].returnUsed).toBe(0.08);
    expect(trace.rows[40].returnUsed).toBe(0.06);
    expect(trace.monteCarlo.years.every((y) => y.meanReturn === 0.06 && y.volatility === 0.15)).toBe(true);
  });

  it('only the scenarios shown: the +$500 one fell under 70% and is left out', () => {
    expect(trace.scenarios.map((s) => s.id)).toEqual(['current-plan-baseline', 'conservative-buffer']);
  });
});

describe('each status generates its own kinds', () => {
  it('exceeding: retire earlier, spend less, save less', () => {
    const { trace } = results.exceedingTdf;
    expect(trace.status).toBe('exceeding');
    expect(trace.scenarios.map((s) => [s.kind, s.changes])).toEqual([
      ['plan', []],
      ['retire-earlier', ['retirementAge']],
      ['spend-less', ['targetIncome']],
      ['save-less', ['monthlySavings']],
    ]);
    const [, early, less, coast] = trace.scenarios;
    expect(early).toMatchObject({ retirementAge: 60, requiredAtAge: 60, projectedAtAge: 60 });
    expect(less.targetIncome).toBeCloseTo(32800, 9);
    expect(coast).toMatchObject({ monthlySavings: 770, yearStartSavings: 0 });
  });

  it('exceeding with ten years to go: spend more replaces retiring earlier', () => {
    const { trace } = results.exceedingShortHorizon;
    expect(trace.scenarios[1]).toMatchObject({ kind: 'spend-more', changes: ['targetIncome'] });
    expect(trace.scenarios[1].targetIncome).toBeCloseTo(51250, 9);
    // Married filing jointly brackets.
    expect(trace.afterTax.taxRate).toBeCloseTo(calculateEffectiveTaxRate(41000, 'marriedJoint'), 15);
  });

  it('coast keeps the yearly share; an entered tax rate is used as is', () => {
    const { trace } = results.exceedingYearStart;
    expect(trace.schedule).toEqual({ monthly: 1500, yearStart: 12000 });
    const coast = trace.scenarios.find((s) => s.kind === 'save-less');
    expect(coast).toMatchObject({ monthlySavings: 1250, yearStartSavings: 6000 });
    expect(trace.afterTax).toMatchObject({ taxRate: 0.12, taxRateSource: 'entered' });
    expect(trace.afterTax.monthly).toBeCloseTo((41000 / 12) * 0.88, 9);
  });

  it('falling: work longer, spend what 4% pays, save more, save to the goal', () => {
    const { trace } = results.fallingTdf;
    expect(trace.status).toBe('falling');
    expect(trace.scenarios.map((s) => [s.kind, s.changes])).toEqual([
      ['plan', []],
      ['work-longer', ['retirementAge']],
      ['spend-affordable', ['targetIncome']],
      ['save-more', ['retirementAge', 'monthlySavings']],
      ['save-to-goal', ['monthlySavings']],
    ]);
    const [, longer, affordable, more, goal] = trace.scenarios;
    expect(longer).toMatchObject({ retirementAge: 75, requiredAtAge: 75, projectedAtAge: 75 });
    expect(affordable.affordableIncomeAtRetirement).toBeCloseTo(trace.projectedBalance * 0.04, 6);
    expect(affordable.requiredBalance).toBeCloseTo(trace.projectedBalance, 6);
    expect(affordable.targetIncome).toBeCloseTo((trace.projectedBalance * 0.04) / trace.inflationFactor, 6);
    expect(more).toMatchObject({ retirementAge: 73, monthlySavings: 1400, requiredAtAge: 73, projectedAtAge: 62 });
    expect(goal.monthlySavings).toBe(900 + 1475);
    expect(goal.minimumSavingsNeeded).toBeGreaterThan(2374.5);
    expect(goal.minimumSavingsNeeded).toBeLessThan(2375.5);
  });
});

describe('save more or less: the plan rerun with each change to the monthly saving', () => {
  it('the drawing example: six reruns, the need unchanged, 1 to 1,000 runs', () => {
    const { trace } = results.example;
    expect(SAVE_MORE_STEPS).toEqual([-1000, -500, 100, 200, 500, 1000]);
    expect(trace.saveMore.map((s) => [s.delta, s.monthlySavings, s.monteCarlo.successes])).toEqual([
      [-1000, 220, 1],
      [-500, 720, 818],
      [100, 1320, 999],
      [200, 1420, 999],
      [500, 1720, 1000],
      [1000, 2220, 1000],
    ]);
    const more = trace.saveMore[4];
    // Each rerun is the engine's own projection and seeded batch for that saving.
    expect(more.projectedBalance).toBe(calculateProjectedBalance({ ...EXAMPLE, monthlySavings: 1720 }));
    expect(more.projectedBalance).toBeCloseTo(4067574.6309, 3);
    expect(more.monteCarlo.successProbability).toBe(runMonteCarloSimulation({ ...EXAMPLE, monthlySavings: 1720 }, 1000));
    expect(more.balanceGap).toBeCloseTo(4067574.6309 - 2884209.0157, 3);
    // The glide path's returns are the plan's.
    expect(more.projection).toEqual({ ...trace.projection, projectedBalance: more.projectedBalance });
  });

  it('custom returns: the two-part projection, at $800 - $500 = $300 a month', () => {
    const { trace } = results.fallingCustom;
    const less = trace.saveMore[0];
    expect(trace.saveMore.map((s) => s.delta)).toEqual([-500, 100, 200, 500, 1000]);
    expect(less).toMatchObject({ delta: -500, monthlySavings: 300, schedule: { monthly: 300, yearStart: 0 } });
    if (less.projection.kind !== 'custom') throw new Error('custom expected');
    // The starting balance grows the same in every rerun; only the saving's part moves.
    const plan = trace.projection;
    if (plan.kind !== 'custom') throw new Error('custom expected');
    expect(less.projection.startingBalanceGrowth).toBe(plan.startingBalanceGrowth);
    expect(less.projectedBalance).toBeCloseTo(543576.2923, 3);
    expect(less.monteCarlo.successes).toBe(0);
    expect(trace.saveMore[4].monteCarlo.successes).toBe(64);
  });

  it('a yearly part is kept and the monthly part takes the change', () => {
    const { trace } = results.exceedingYearStart;
    expect(trace.saveMore[0]).toMatchObject({ monthlySavings: 1500, schedule: { monthly: 500, yearStart: 12000 } });
    expect(trace.saveMore[5].schedule).toEqual({ monthly: 2500, yearStart: 12000 });
  });

  it('nothing saved: the steps below $0 are left out', () => {
    expect(results.nothingSaved.trace.saveMore.map((s) => s.delta)).toEqual([100, 200, 500, 1000]);
  });
});

describe('edges', () => {
  it('a plan that runs out names the first age at 0', () => {
    const { trace, netWorthByAge } = results.runsOut;
    const firstZero = Number(Object.keys(netWorthByAge).find((age) => netWorthByAge[Number(age)] <= 0));
    expect(trace.keyPoints.depletionAge).toBe(firstZero);
    expect(trace.keyPoints.depletionAge).toBeGreaterThan(60);
    expect(trace.keyPoints.end).toEqual({ age: 95, balance: 0 });
    // Claimed at 70, after a retirement at 60.
    expect(trace.keyPoints.socialSecurityStartAge).toBe(70);
    expect(trace.monteCarlo.successes).toBe(0);
  });

  it('Social Security at or before the retirement age is not a key point', () => {
    expect(results.ssAtRetirement.trace.keyPoints.socialSecurityStartAge).toBeNull();
    expect(results.exceedingShortHorizon.trace.keyPoints.socialSecurityStartAge).toBeNull();
    expect(results.fallingCustom.trace.socialSecurity.choices[0].age).toBe(62);
  });

  it('a plan that ends at retirement: no spending rows, Social Security never starts', () => {
    const { trace } = results.noSpendingYears;
    expect(trace.yearsSpending).toBe(0);
    expect(trace.rows.some((row) => row.phase === 'spending')).toBe(false);
    expect(trace.keyPoints.socialSecurityStartAge).toBeNull();
    expect(trace.keyPoints.end).toEqual(trace.keyPoints.retirement);
    expect(trace.monteCarlo).toMatchObject({ successes: 1000, years: [] });
  });

  it('nothing saved: the initial rate is 0 over a 0 balance', () => {
    const { trace } = results.nothingSaved;
    expect(trace.initialWithdrawal.denominator).toBe(0);
    expect(trace.initialWithdrawal.rate).toBe(0);
  });
});

describe('the trace agrees with the result fields on every pinned case', () => {
  for (const [name, inputs] of Object.entries(RETIREMENT_CASES)) {
    it(name, () => {
      const result = results[name];
      const { trace } = result;

      expect(trace.scenarios.map((s) => s.id)).toEqual(result.scenarios.map((s) => s.id));
      result.scenarios.forEach((scenario, i) => {
        const t = trace.scenarios[i];
        expect(t.monteCarlo.successes / t.monteCarlo.runs).toBe(scenario.successProbability);
        expect(t.monteCarlo.successProbability).toBe(scenario.successProbability);
        expect(t.afterTax.monthly).toBe(scenario.monthlyWithdrawal);
        expect(t.requiredBalance).toBe(scenario.requiredBalance);
        expect(t.projectedBalance).toBe(scenario.projectedBalance);
        expect(t.requiredAtAge).toBe(scenario.retirementAge);
        expect(t.yearsOfIncome).toBe(scenario.yearsOfIncome);
      });

      expect(trace.monteCarlo.successProbability).toBe(result.scenarios[0].successProbability);
      expect(trace.monteCarlo.successProbability).toBe(runMonteCarloSimulation(inputs, 1000));
      expect(trace.afterTax).toEqual(trace.scenarios[0].afterTax);
      expect(trace.requiredBalance).toBe(result.scenarios[0].requiredBalance);
      expect(trace.projectedBalance).toBe(result.scenarios[0].projectedBalance);
      expect(trace.initialWithdrawal.rate).toBe(result.initialWithdrawalRate);
      expect(trace.initialWithdrawal.rate).toBe(calculateInitialWithdrawalRate(inputs));

      const ages = Object.keys(result.netWorthByAge).map(Number);
      expect(trace.rows.map((row) => row.age)).toEqual(ages);
      for (const row of trace.rows) {
        expect(row.balance).toBe(result.netWorthByAge[row.age]);
        expect(row.yearsFromNow).toBe(row.age - inputs.startingAge);
        if (row.phase === 'spending') {
          const w = row.withdrawal;
          if (!w) throw new Error('spending row without a withdrawal');
          expect(w.net).toBe(result.withdrawalsByAge[row.age]);
          expect(w.net).toBe(Math.max(0, w.incomeNeed + w.healthcare - w.socialSecurity));
        } else {
          expect(row.age in result.withdrawalsByAge).toBe(false);
        }
      }
      expect(trace.rows.filter((row) => row.phase === 'spending')).toHaveLength(trace.yearsSpending);
      expect(trace.rows[trace.yearsSaving].balance).toBe(trace.projectedBalance);

      const spendingReturns = trace.rows.filter((row) => row.phase === 'spending').map((row) => row.returnUsed);
      expect(trace.monteCarlo.years.map((y) => y.meanReturn)).toEqual(spendingReturns);
    });
  }

  it('survives structured clone (it crosses the worker boundary)', () => {
    for (const result of Object.values(results)) {
      expect(structuredClone(result.trace)).toEqual(result.trace);
      expect(JSON.parse(JSON.stringify(result.trace))).toEqual(result.trace);
    }
  });

  it('EXAMPLE is the example case', () => {
    expect(RETIREMENT_CASES.example).toBe(EXAMPLE);
  });
});
