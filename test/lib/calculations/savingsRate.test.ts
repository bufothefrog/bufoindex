/**
 * requiredSavingsCurve: the level monthly saving that brings the balance at
 * each retirement age to the Need step 4 shows for that age, in nominal
 * dollars: Need = target x (1 + inflation)^years / 4%, the balance grown as
 * the engine grows it (the custom return, or the glide path by age).
 *
 * The three tables pin a custom return at zero inflation, where the rule
 * before the fix (today's-dollar target, accumulationReturn always) and the
 * rule now agree, so they did not move. The cases with inflation or a
 * target-date plan are hand-computed, or pinned from an independent
 * re-implementation of the rule (not from the module under test) where the
 * glide path makes hand arithmetic long.
 */

import { describe, expect, it } from 'vitest';
import type { RetirementInputs } from '@/lib/calculations/retirement';
import { RETIREMENT_CALCULATOR } from '@/lib/calculators/retirement/definition';
import { engineInputsFor } from '@/lib/calculators/runtime';
import { getDefaultFinancialProfile, normalizeProfile } from '@/lib/profile/defaults';
import { yearStartShareOf } from '@/lib/calculations/contributionSchedule';
import { ownerYearStartRaw } from '@/test/factories/accountsFixtures';
import { requiredSavingsCurve, type SavingsRateInputs } from '@/lib/calculations/savingsRate';

/** [retirementAge, requiredSavingsRate, requiredMonthlySavings] */
type Row = [number, number, number];

const rows = (inputs: SavingsRateInputs): Row[] =>
  requiredSavingsCurve(inputs).map((p) => [p.retirementAge, p.requiredSavingsRate, p.requiredMonthlySavings]);

// Exponentiation is not bit-identical across JavaScript engine versions (the
// V8 in Node 24 differs from Node 22 by one ulp for some arguments), so the
// computed columns are compared to nine significant digits, far tighter than
// anything the chart shows. Row counts and retirement ages stay exact.
const REL_TOL = 1e-9;
const COLUMNS = ['retirementAge', 'requiredSavingsRate', 'requiredMonthlySavings'] as const;

function expectRowsClose(actual: Row[], expected: Row[]): void {
  expect(actual.length, 'number of rows').toBe(expected.length);
  expected.forEach((want, i) => {
    const got = actual[i];
    expect(got[0], `row ${i} ${COLUMNS[0]}`).toBe(want[0]);
    for (const col of [1, 2] as const) {
      const diff = Math.abs(got[col] - want[col]);
      const ok = diff <= REL_TOL * Math.max(1, Math.abs(want[col]));
      expect(
        ok,
        `row ${i} (age ${want[0]}) ${COLUMNS[col]}: expected ${want[col]}, received ${got[col]}`,
      ).toBe(true);
    }
  });
}

/** The old retirement store defaults (the calculator's first screen before the rebuild). */
const DEFAULTS: RetirementInputs = {
  startingAge: 25,
  retirementAge: 60,
  lifeExpectancy: 85,
  targetIncome: 80000,
  startingBalance: 10000,
  currentIncome: 100000,
  incomeAmount: 100000,
  incomePeriod: 'yearly',
  monthlySavings: 2000,
  necessaryMonthlyExpenses: 4000,
  accumulationReturn: 0.08,
  retirementReturn: 0.06,
  inflationRate: 0.03,
  socialSecurityAge: 67,
  socialSecurityBenefit: 30000,
  healthcareCostMultiplier: 1,
  volatility: 0.15,
  filingStatus: 'single',
  state: 'TX',
  riskProfile: 'tdf',
  effectiveTaxRate: null,
  estimatedAnnualHealthcareCost: null,
};

/** The old defaults on a custom return with no inflation: the case the tables pin. */
const FLAT = { ...DEFAULTS, riskProfile: 'custom', inflationRate: 0 } as const;

describe('requiredSavingsCurve: re-pinned tables at the effective monthly rate (custom return, no inflation)', () => {
  // Before PR 5 (r / 12): age 45 39.796048695539085% / 3,316.34; age 60
  // 9.68914442360643% / 807.43; age 70 3.823944171098586% / 318.66.
  it('the old defaults: ages 45 to 70 at an 8% return', () => {
    expectRowsClose(rows(FLAT), [
      [45, 41.196350593962656, 3433.029216163555],
      [46, 37.31690315934331, 3109.741929945276],
      [47, 33.85954931208871, 2821.6291093407262],
      [48, 30.767644527004105, 2563.970377250342],
      [49, 27.993960185997878, 2332.8300154998233],
      [50, 25.49880475890128, 2124.9003965751067],
      [51, 23.24857846353299, 1937.3815386277493],
      [52, 21.21464900375289, 1767.8874169794074],
      [53, 19.372468100573442, 1614.3723417144536],
      [54, 17.700870680632185, 1475.0725567193488],
      [55, 16.181514090815945, 1348.4595075679954],
      [56, 14.79842571101344, 1233.2021425844534],
      [57, 13.537635245496112, 1128.1362704580094],
      [58, 12.386873725048826, 1032.2394770874023],
      [59, 11.335325481060558, 944.6104567550465],
      [60, 10.373422494339026, 864.4518745282522],
      [61, 9.4926728775152, 791.0560731262667],
      [62, 8.685517032830486, 723.7930860692072],
      [63, 7.945206387680927, 662.1005323067438],
      [64, 7.265700656817977, 605.4750547348314],
      [65, 6.641580391085933, 553.4650325904944],
      [66, 6.06797220546005, 505.6643504550041],
      [67, 5.540484576340542, 461.7070480283785],
      [68, 5.05515249111309, 421.2627075927575],
      [69, 4.6083895455746875, 384.032462131224],
      [70, 4.196946334828646, 349.7455279023872],
    ]);
  });

  it('a zero return from 40: straight-line contributions, capped at 100% until age 57', () => {
    const inputs = {
      ...FLAT,
      startingAge: 40,
      startingBalance: 50000,
      targetIncome: 60000,
      currentIncome: 90000,
      accumulationReturn: 0,
    };
    expectRowsClose(rows(inputs), [
      [50, 100, 12083.333333333334],
      [51, 100, 10984.848484848484],
      [52, 100, 10069.444444444445],
      [53, 100, 9294.871794871795],
      [54, 100, 8630.952380952382],
      [55, 100, 8055.555555555556],
      [56, 100, 7552.083333333333],
      [57, 94.77124183006535, 7107.843137254902],
      [58, 89.50617283950616, 6712.962962962963],
      [59, 84.7953216374269, 6359.649122807017],
      [60, 80.55555555555556, 6041.666666666667],
      [61, 76.71957671957671, 5753.9682539682535],
      [62, 73.23232323232324, 5492.424242424242],
      [63, 70.04830917874396, 5253.623188405797],
      [64, 67.12962962962963, 5034.722222222223],
      [65, 64.44444444444444, 4833.333333333333],
      [66, 61.96581196581196, 4647.4358974358975],
      [67, 59.67078189300412, 4475.308641975309],
      [68, 57.539682539682545, 4315.476190476191],
      [69, 55.55555555555556, 4166.666666666667],
      [70, 53.70370370370371, 4027.777777777778],
    ]);
  });

  it('a large balance from 50: capped at 60, then the balance alone gets there', () => {
    const inputs = {
      ...FLAT,
      startingAge: 50,
      startingBalance: 900000,
      targetIncome: 60000,
      currentIncome: 1000,
      accumulationReturn: 0.05,
    };
    expectRowsClose(rows(inputs), [
      // Before PR 5: 218.92282893874392.
      [60, 100, 220.2263520239225],
      [61, 0, 0],
      [62, 0, 0],
      [63, 0, 0],
      [64, 0, 0],
      [65, 0, 0],
      [66, 0, 0],
      [67, 0, 0],
      [68, 0, 0],
      [69, 0, 0],
      [70, 0, 0],
    ]);
  });
});

describe('requiredSavingsCurve: hand-computed cases', () => {
  const base: SavingsRateInputs = {
    startingAge: 40,
    targetIncome: 40000,
    startingBalance: 0,
    accumulationReturn: 0,
    currentIncome: 200000,
    inflationRate: 0,
    riskProfile: 'custom',
  };

  it('divides the gap evenly over the months at a zero return', () => {
    // $40,000 / 4% = $1,000,000. At 50: 120 months, $8,333.33 a month,
    // $100,000 a year, 50% of $200,000. At 70: 360 months, $2,777.78 a month,
    // $33,333.33 a year, 16.67%.
    const curve = requiredSavingsCurve(base);
    expect(curve[0].retirementAge).toBe(50);
    expect(curve[0].requiredMonthlySavings).toBeCloseTo(8333.33, 2);
    expect(curve[0].requiredSavingsRate).toBeCloseTo(50, 10);
    const last = curve[curve.length - 1];
    expect(last.retirementAge).toBe(70);
    expect(last.requiredMonthlySavings).toBeCloseTo(2777.78, 2);
    expect(last.requiredSavingsRate).toBeCloseTo(16.6667, 4);
  });

  it('uses the annuity payment at a positive return', () => {
    // 12% a year compounds monthly at i = 1.12^(1/12) - 1 = 0.00948879.
    // $4,000 / 4% = $100,000 needed at 45, 120 months out:
    // (1.12^10 - 1) / i = 2.1058482 / 0.00948879 = 221.92992, so
    // $100,000 / 221.92992 = $450.59 a month, $5,407.11 a year, 5.4071% of
    // $100,000. (At r / 12 before PR 5: $434.71, 5.2165%.)
    const [first] = requiredSavingsCurve({
      ...base,
      startingAge: 35,
      targetIncome: 4000,
      accumulationReturn: 0.12,
      currentIncome: 100000,
    });
    expect(first.retirementAge).toBe(45);
    expect(first.requiredMonthlySavings).toBeCloseTo(450.59, 2);
    expect(first.requiredSavingsRate).toBeCloseTo(5.4071, 4);
  });

  it('nets the grown starting balance off the target', () => {
    // $500,000 at 0% stays $500,000, so contributions cover the other
    // $500,000: at 50, $500,000 / 120 = $4,166.67 a month, 25% of $200,000.
    const [first] = requiredSavingsCurve({ ...base, startingBalance: 500000 });
    expect(first.requiredMonthlySavings).toBeCloseTo(4166.67, 2);
    expect(first.requiredSavingsRate).toBeCloseTo(25, 10);
  });

  it('is zero at every age once the starting balance covers the target', () => {
    const curve = requiredSavingsCurve({ ...base, startingBalance: 1_000_000 });
    expect(curve).toHaveLength(21);
    expect(curve.every((p) => p.requiredSavingsRate === 0 && p.requiredMonthlySavings === 0)).toBe(true);
  });

  it('starts at 45 for a young saver and ten years out for an older one', () => {
    expect(requiredSavingsCurve({ ...base, startingAge: 20 })[0].retirementAge).toBe(45);
    expect(requiredSavingsCurve({ ...base, startingAge: 20 })).toHaveLength(26);
    expect(requiredSavingsCurve({ ...base, startingAge: 52 }).map((p) => p.retirementAge)).toEqual([
      62, 63, 64, 65, 66, 67, 68, 69, 70,
    ]);
  });

  it('has one point at a starting age of 60 and none after it', () => {
    expect(requiredSavingsCurve({ ...base, startingAge: 60 }).map((p) => p.retirementAge)).toEqual([70]);
    expect(requiredSavingsCurve({ ...base, startingAge: 61 })).toEqual([]);
  });

  it('caps the rate at 100% when there is no current income', () => {
    const [first] = requiredSavingsCurve({ ...base, currentIncome: 0 });
    expect(first.requiredSavingsRate).toBe(100);
    expect(first.requiredMonthlySavings).toBeCloseTo(8333.33, 2);
  });
});

describe('requiredSavingsCurve: the effective monthly rate and the start-of-year share (PR 5)', () => {
  // E7: $40,000 / 4% = $1,000,000, S = 0, 20 years at 8%, income $100,000.
  const e7: SavingsRateInputs = {
    startingAge: 25,
    targetIncome: 40000,
    startingBalance: 0,
    accumulationReturn: 0.08,
    currentIncome: 100000,
    inflationRate: 0,
    riskProfile: 'custom',
  };
  const age45 = (inputs: SavingsRateInputs) => requiredSavingsCurve(inputs).find((p) => p.retirementAge === 45)!;

  it('E7 all monthly: A_m = (1.08^20 - 1) / i8 = 568.9991, PMT 1,757.4721 (21.0897%)', () => {
    // Before PR 5, at r / 12: ((1 + 0.08/12)^240 - 1) / (0.08/12) = 589.0204, PMT 1,697.7340 (20.373%).
    const point = age45(e7);
    expect(point.requiredMonthlySavings).toBeCloseTo(1757.4721, 4);
    expect(point.requiredSavingsRate).toBeCloseTo(21.0897, 4);
  });

  it('E7 share 1: A_y = 1.08 x 3.660957 / 0.08 = 49.42292 a year, T = 1e6 / (12 x 49.42292) = 1,686.1272 (20.234%)', () => {
    const point = age45({ ...e7, yearStartShare: 1 });
    expect(point.requiredMonthlySavings).toBeCloseTo(1686.1272, 4);
    expect(point.requiredSavingsRate).toBeCloseTo(20.2335, 3);
  });

  it('a share above 1 or NaN is clamped (to 1 and to 0)', () => {
    expect(age45({ ...e7, yearStartShare: 3 }).requiredMonthlySavings).toBeCloseTo(1686.1272, 4);
    expect(age45({ ...e7, yearStartShare: Number.NaN }).requiredMonthlySavings).toBeCloseTo(1757.4721, 4);
  });

  it('zero-return rows stay (need <= 0 gives 0 at any share)', () => {
    const curve = requiredSavingsCurve({ ...e7, startingBalance: 2_000_000, yearStartShare: 0.5 });
    expect(curve.every((p) => p.requiredMonthlySavings === 0 && p.requiredSavingsRate === 0)).toBe(true);
  });

  it('a share above 1 is clamped on a target-date plan too', () => {
    const tdf = { ...e7, riskProfile: 'tdf' } as const;
    expect(age45({ ...tdf, yearStartShare: 3 }).requiredMonthlySavings).toBeCloseTo(
      age45({ ...tdf, yearStartShare: 1 }).requiredMonthlySavings,
      10
    );
  });
});

describe('requiredSavingsCurve: the target inflated to each retirement age', () => {
  const base: SavingsRateInputs = {
    startingAge: 60,
    targetIncome: 40000,
    startingBalance: 0,
    accumulationReturn: 0,
    currentIncome: 200000,
    inflationRate: 0.03,
    riskProfile: 'custom',
  };

  it('a zero return: the inflated need spread evenly over the months', () => {
    // At 70, 10 years: 40,000 x 1.03^10 = 40,000 x 1.3439164 = 53,756.66 a
    // year; / 4% = 1,343,916.38 need. 120 months: 1,343,916.38 / 120 =
    // 11,199.30 a month, 134,391.64 a year, 67.196% of 200,000.
    const [point] = requiredSavingsCurve(base);
    expect(point.retirementAge).toBe(70);
    expect(point.years).toBe(10);
    expect(point.inflatedTargetIncome).toBeCloseTo(53756.66, 2);
    expect(point.requiredBalance).toBeCloseTo(1343916.38, 2);
    expect(point.startingBalanceGrowth).toBe(0);
    expect(point.growthPerMonthlyDollar).toBeCloseTo(120, 10);
    expect(point.requiredMonthlySavings).toBeCloseTo(11199.3, 2);
    expect(point.requiredSavingsRate).toBeCloseTo(67.196, 3);
    expect(point.firstReturn).toBe(0);
    expect(point.lastReturn).toBe(0);
  });

  it('E7 with 3% inflation: 1,000,000 x 1.03^20 / 568.9991 = 3,174.19 a month (38.09%)', () => {
    // 1.03^20 = 1.8061112, so the need at 45 is 1,806,111.23. The growth of
    // 1 a month over 240 months at i = 1.08^(1/12) - 1 is 568.9991 (the E7
    // case above): 1,806,111.23 / 568.9991 = 3,174.19 a month, 38,090.28 a
    // year, 38.090% of 100,000. Without the inflation it was 1,757.47.
    const point = requiredSavingsCurve({ ...base, startingAge: 25, accumulationReturn: 0.08, currentIncome: 100000 }).find(
      (p) => p.retirementAge === 45
    )!;
    expect(point.requiredBalance).toBeCloseTo(1806111.23, 2);
    expect(point.growthPerMonthlyDollar).toBeCloseTo(568.9991, 4);
    expect(point.requiredMonthlySavings).toBeCloseTo(3174.19, 2);
    expect(point.requiredSavingsRate).toBeCloseTo(38.090, 3);
  });
});

describe('requiredSavingsCurve: a target-date plan follows the glide path', () => {
  // From 60 the glide path holds 50% stocks at 60 and 2 points fewer a year
  // to 40% at 65, then half a point fewer a year: at 10% stocks and 4% bonds
  // the yearly returns for ages 60 to 69 are 7.00, 6.88, 6.76, 6.64, 6.52,
  // 6.40, 6.37, 6.34, 6.31, 6.28%.
  const base: SavingsRateInputs = {
    startingAge: 60,
    targetIncome: 40000,
    startingBalance: 100000,
    accumulationReturn: 0.5, // ignored on a target-date plan
    currentIncome: 100000,
    inflationRate: 0,
    riskProfile: 'tdf',
  };

  it('all saving at each year start: the products of the yearly returns', () => {
    // Today's balance: 100,000 x 1.07 x 1.0688 x ... x 1.0628 = 100,000 x
    // 1.8859197 = 188,591.97. Each year-start deposit of 12 grows by the
    // returns of the years left: 12 x (1.8859197 + 1.7625417 + 1.6490847 +
    // 1.5446653 + 1.4484859 + 1.3598253 + 1.2780313 + 1.2014960 + 1.1298627
    // + 1.0628) = 12 x 14.3227125 = 171.87255 per 1 a month. Need 40,000 /
    // 4% = 1,000,000: (1,000,000 - 188,591.97) / 171.87255 = 4,720.99 a
    // month, 56,651.84 a year, 56.652% of 100,000.
    const [point] = requiredSavingsCurve({ ...base, yearStartShare: 1 });
    expect(point.retirementAge).toBe(70);
    expect(point.startingBalanceGrowth).toBeCloseTo(188591.97, 2);
    expect(point.growthPerMonthlyDollar).toBeCloseTo(171.87255, 5);
    expect(point.requiredMonthlySavings).toBeCloseTo(4720.99, 2);
    expect(point.requiredSavingsRate).toBeCloseTo(56.652, 3);
    expect(point.firstReturn).toBeCloseTo(0.07, 12);
    expect(point.lastReturn).toBeCloseTo(0.0628, 12);
  });

  it('all monthly: the same balance growth, 166.05783 per 1 a month (independent re-implementation)', () => {
    // Each year compounds monthly at (1 + r)^(1/12) - 1 for that year's age,
    // a deposit at each month end. (1,000,000 - 188,591.97) / 166.05783 =
    // 4,886.30 a month, 58.636%.
    const [point] = requiredSavingsCurve(base);
    expect(point.startingBalanceGrowth).toBeCloseTo(188591.97, 2);
    expect(point.growthPerMonthlyDollar).toBeCloseTo(166.05783, 5);
    expect(point.requiredMonthlySavings).toBeCloseTo(4886.3, 2);
    expect(point.requiredSavingsRate).toBeCloseTo(58.636, 3);
  });
});

describe('requiredSavingsCurve: real profiles (target-date fund, 3% inflation)', () => {
  // Pinned from an independent re-implementation of the rule.
  it('the default profile: 45 2,626.80 / 30.309%; 55 1,347.36 / 15.546%; 65 808.26 / 9.326%', () => {
    // Before the fix (today's-dollar target, 8% always): 45 1,596.62 / 18.423%;
    // 55 549.10 / 6.336%; 65 149.60 / 1.726%.
    const inputs = engineInputsFor(RETIREMENT_CALCULATOR, getDefaultFinancialProfile());
    expect(inputs.riskProfile).toBe('tdf');
    expect(yearStartShareOf(inputs.monthlySavings, inputs.yearStartSavings)).toBe(0);
    const curve = requiredSavingsCurve(inputs);
    const at = (age: number) => curve.find((p) => p.retirementAge === age)!;
    expect(at(45).requiredMonthlySavings).toBeCloseTo(2626.8, 2);
    expect(at(50).requiredMonthlySavings).toBeCloseTo(1840.63, 2);
    expect(at(55).requiredMonthlySavings).toBeCloseTo(1347.36, 2);
    expect(at(60).requiredMonthlySavings).toBeCloseTo(1025.74, 2);
    expect(at(65).requiredMonthlySavings).toBeCloseTo(808.26, 2);
    expect(at(70).requiredMonthlySavings).toBeCloseTo(651.13, 2);
    expect(at(45).requiredSavingsRate).toBeCloseTo(30.309, 3);
    expect(at(55).requiredSavingsRate).toBeCloseTo(15.546, 3);
    expect(at(65).requiredSavingsRate).toBeCloseTo(9.326, 3);
    // 41,000 x 1.03^40 / 4% = 3,343,588.74, the Need step 4 shows at 65.
    expect(at(65).requiredBalance).toBeCloseTo(3343588.74, 2);
  });

  it('the owner with the Roth IRA once a year: share 7,500 / 38,340 = 0.19562; 45 1,882.56, 65 194.54', () => {
    const inputs = engineInputsFor(RETIREMENT_CALCULATOR, normalizeProfile(ownerYearStartRaw()));
    const share = yearStartShareOf(inputs.monthlySavings, inputs.yearStartSavings);
    expect(share).toBeCloseTo(0.19562, 5);
    const withShare = requiredSavingsCurve({ ...inputs, yearStartShare: share });
    const allMonthly = requiredSavingsCurve(inputs);
    const at = (curve: typeof withShare, age: number) => curve.find((p) => p.retirementAge === age)!;
    // Before the fix: 45 927.07 (7.13%), 50 327.80, 55 to 70 zero.
    expect(at(withShare, 45).requiredMonthlySavings).toBeCloseTo(1882.56, 2);
    expect(at(withShare, 45).requiredSavingsRate).toBeCloseTo(14.48, 2);
    expect(at(withShare, 50).requiredMonthlySavings).toBeCloseTo(1154.51, 2);
    expect(at(withShare, 65).requiredMonthlySavings).toBeCloseTo(194.54, 2);
    expect(at(withShare, 70).requiredMonthlySavings).toBeCloseTo(48.04, 2);
    // The same plan all monthly.
    expect(at(allMonthly, 45).requiredMonthlySavings).toBeCloseTo(1900.63, 2);
    expect(at(allMonthly, 65).requiredMonthlySavings).toBeCloseTo(196.36, 2);
  });
});
