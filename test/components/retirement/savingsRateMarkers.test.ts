import { describe, expect, it } from 'vitest';
import { RETIREMENT_CALCULATOR } from '@/lib/calculators/retirement/definition';
import { engineInputsFor } from '@/lib/calculators/runtime';
import { getDefaultFinancialProfile, normalizeProfile } from '@/lib/profile/defaults';
import { ownerYearStartRaw } from '@/test/factories/accountsFixtures';
import {
  savingsRateKeyPoints,
  savingsRateLines,
  savingsRateMarkers,
  type SavingsRateMarkerInputs,
} from '@/app/(site)/tools/retirement-calculator/components/savingsRateMarkers';

// Zero return and zero inflation keep the curve hand-computable: the
// required balance is target / 4% = $1,000,000, and with no starting balance
// the level monthly contribution is $1,000,000 / months.
const ZERO_RETURN: SavingsRateMarkerInputs = {
  startingAge: 30,
  targetIncome: 40000,
  startingBalance: 0,
  accumulationReturn: 0,
  currentIncome: 50000,
  monthlySavings: 500,
  retirementAge: 65,
  inflationRate: 0,
  riskProfile: 'custom',
};

describe('savingsRateMarkers', () => {
  it('derives the current rate with the engine formula and reads the planned age off the curve', () => {
    const m = savingsRateMarkers(ZERO_RETURN);
    // $500 x 12 / $50,000 = 12%.
    expect(m.currentSavingsRate).toBeCloseTo(12, 10);
    // 35 years = 420 months: $1,000,000 / 420 = $2,380.95 a month,
    // x 12 / $50,000 = 57.142857%.
    expect(m.plannedPoint?.retirementAge).toBe(65);
    expect(m.plannedPoint?.requiredSavingsRate).toBeCloseTo(57.142857, 5);
    expect(m.plannedPoint?.requiredMonthlySavings).toBeCloseTo(2380.952381, 5);
    expect(m.ageRange).toEqual({ from: 45, to: 70 });
    expect(m.curve).toHaveLength(26);
    expect(m.sentence).toBe('Your current savings rate is 12%. Retiring at 65 needs about 57%.');
  });

  it('rounds to whole percent with a growing balance', () => {
    const m = savingsRateMarkers({
      startingAge: 25,
      targetIncome: 80000,
      startingBalance: 10000,
      accumulationReturn: 0.08,
      currentIncome: 100000,
      monthlySavings: 2000,
      retirementAge: 60,
      inflationRate: 0,
      riskProfile: 'custom',
    });
    expect(m.currentSavingsRate).toBeCloseTo(24, 10);
    // $10,000 grows to $147,853 over 35 years at 8%; the remaining
    // $1,852,147 needs $864.45 a month at i = 1.08^(1/12) - 1 over 420
    // months, 10.373%. (Before PR 5, at 8%/12: $807.43, 9.689%.)
    expect(m.plannedPoint?.requiredSavingsRate).toBeCloseTo(10.373422, 5);
    expect(m.sentence).toBe('Your current savings rate is 24%. Retiring at 60 needs about 10%.');
  });

  it('says when a retirement age lies outside the plotted range, and plots no dot', () => {
    const early = savingsRateMarkers({ ...ZERO_RETURN, retirementAge: 40 });
    expect(early.plannedPoint).toBeNull();
    expect(early.currentSavingsRate).toBeCloseTo(12, 10);
    expect(early.sentence).toBe(
      'Your current savings rate is 12%. Retiring at 40 is outside the plotted ages (45 to 70).'
    );

    const late = savingsRateMarkers({ ...ZERO_RETURN, retirementAge: 72 });
    expect(late.plannedPoint).toBeNull();
    expect(late.sentence).toBe(
      'Your current savings rate is 12%. Retiring at 72 is outside the plotted ages (45 to 70).'
    );
  });

  it('has no marker and no sentence when income is zero', () => {
    const m = savingsRateMarkers({ ...ZERO_RETURN, currentIncome: 0 });
    expect(m.currentSavingsRate).toBeNull();
    expect(m.plannedPoint).toBeNull();
    expect(m.ageRange).toBeNull();
    expect(m.sentence).toBe('');
  });

  it('speaks only of the current rate when the curve is empty', () => {
    // Starting at 65, no age up to 70 is ten years out.
    const m = savingsRateMarkers({ ...ZERO_RETURN, startingAge: 65, retirementAge: 67 });
    expect(m.curve).toEqual([]);
    expect(m.plannedPoint).toBeNull();
    expect(m.ageRange).toBeNull();
    expect(m.sentence).toBe('Your current savings rate is 12%.');
  });

  it('words the ends of the curve: no further savings, and the 100% cap', () => {
    const funded = savingsRateMarkers({
      ...ZERO_RETURN,
      startingBalance: 2000000,
      retirementAge: 55,
    });
    expect(funded.plannedPoint?.requiredSavingsRate).toBe(0);
    expect(funded.sentence).toBe(
      'Your current savings rate is 12%. Retiring at 55 needs no further savings: the starting balance alone reaches the target.'
    );

    // 15 years = 180 months: $5,555.56 a month is $66,667 a year, over the
    // $50,000 income, so the curve caps at 100%.
    const capped = savingsRateMarkers({ ...ZERO_RETURN, retirementAge: 45 });
    expect(capped.plannedPoint?.requiredSavingsRate).toBe(100);
    expect(capped.sentence).toBe(
      'Your current savings rate is 12%. Retiring at 45 needs 100% of current income or more.'
    );
  });
});

describe('savingsRateMarkers: real profiles (target-date fund, 3% inflation)', () => {
  it('the default sentence', () => {
    const inputs = engineInputsFor(RETIREMENT_CALCULATOR, getDefaultFinancialProfile());
    const m = savingsRateMarkers(inputs);
    // 65: 808.26 a month, 9.326% (149.60, 1.726% before the target was inflated).
    expect(m.plannedPoint?.requiredSavingsRate).toBeCloseTo(9.326, 3);
    expect(m.sentence).toBe('Your current savings rate is 18%. Retiring at 65 needs about 9%.');
  });

  it('reads the start-of-year share from monthlySavings and yearStartSavings', () => {
    const inputs = { ...engineInputsFor(RETIREMENT_CALCULATOR, normalizeProfile(ownerYearStartRaw())), retirementAge: 45 };
    expect(inputs.yearStartSavings).toBe(7500);
    // Share 7,500 / (12 x 3,195) = 0.19562: 1,882.56 a month, 14.48%.
    expect(savingsRateMarkers(inputs).plannedPoint?.requiredSavingsRate).toBeCloseTo(14.48, 2);
    // The same inputs all monthly: 1,900.63 a month, 14.62%.
    expect(savingsRateMarkers({ ...inputs, yearStartSavings: 0 }).plannedPoint?.requiredSavingsRate).toBeCloseTo(14.62, 2);
  });
});

describe('savingsRateKeyPoints and savingsRateLines', () => {
  it('names the current rate and the planned age; the curve prints one line per age', () => {
    const m = savingsRateMarkers(ZERO_RETURN);
    expect(savingsRateKeyPoints(m)).toEqual([
      { id: 'rate', age: null, rate: 12, label: 'saving 12% of pay now' },
      { id: 'planned', age: 65, rate: m.plannedPoint?.requiredSavingsRate, label: '65: needs about 57%' },
    ]);
    const lines = savingsRateLines(m);
    expect(lines[lines.length - 1]).toBe('retire at 70: 2,083 a month = 50% of pay');
    expect(lines.slice(1, 9)).toEqual([
      { heading: 'Retire at 65' },
      { expression: '40,000 x 1^35', result: '40,000', after: 'a year at 65' },
      { expression: '40,000 / 4%', result: '1,000,000', after: 'need' },
      { expression: '0 x 1^35', result: '0', after: "from today's balance" },
      { expression: '1 a month for 35 years', result: '420', after: 'per 1 a month' },
      { expression: '(1,000,000 - 0) / 420', result: '2,381', after: 'a month' },
      { expression: '2,381 x 12 / 50,000', result: '57.1%', after: 'of pay' },
      { heading: 'Every age' },
    ]);
    expect(lines).toHaveLength(1 + 8 + m.curve.length);
  });

  it('a planned age past what the start covers, an age off the curve, and no income', () => {
    const funded = savingsRateMarkers({ ...ZERO_RETURN, startingBalance: 2_000_000 });
    expect(savingsRateKeyPoints(funded)[1].label).toBe('65: needs nothing more');
    const capped = savingsRateMarkers({ ...ZERO_RETURN, retirementAge: 45, currentIncome: 10_000 });
    expect(savingsRateKeyPoints(capped)[1].label).toBe('45: needs 100% of pay or more');
    expect(savingsRateKeyPoints(savingsRateMarkers({ ...ZERO_RETURN, retirementAge: 72 })).map((k) => k.id)).toEqual(['rate']);
    expect(savingsRateKeyPoints(savingsRateMarkers({ ...ZERO_RETURN, currentIncome: 0 }))).toEqual([]);
    expect(savingsRateLines(savingsRateMarkers({ ...ZERO_RETURN, startingAge: 65, retirementAge: 67 }))).toEqual([
      'no retirement age from 45 to 70 is ten years away',
    ]);
  });
});

describe('savingsRateLines: the page example worked through', () => {
  // 30, $25,000 saved, $1,220 a month of $104,000 pay, retire at 65 on
  // $41,000, target-date fund, 3% inflation.
  const EXAMPLE: SavingsRateMarkerInputs = {
    startingAge: 30,
    targetIncome: 41000,
    startingBalance: 25000,
    accumulationReturn: 0.08,
    currentIncome: 104000,
    monthlySavings: 1220,
    yearStartSavings: 0,
    retirementAge: 65,
    inflationRate: 0.03,
    riskProfile: 'tdf',
  };

  it('states the rule, the need as step 4 has it, the glide-path growth and the saving', () => {
    const m = savingsRateMarkers(EXAMPLE);
    expect(savingsRateKeyPoints(m).map((k) => k.label)).toEqual(['saving 14% of pay now', '65: needs about 13%']);
    const lines = savingsRateLines(m, 'today');
    expect(lines[0]).toEqual({
      note:
        "For each age: the need as in step 4 (the target income inflated to that age, over 4%), and the saving, held flat from today, that with today's balance grows to it; each year grows at the target-date fund's return for that year's age. Like step 4, the need leaves out Social Security and healthcare.",
    });
    expect(lines.slice(1, 11)).toEqual([
      { heading: 'Retire at 65' },
      { expression: '41,000 x 1.03^35', result: '115,368', after: 'a year at 65' },
      { expression: '115,368 / 4%', result: '2,884,209', after: 'need' },
      { expression: '2,884,209 / 1.03^35', result: '1,025,000', after: "need in today's dollars" },
      { note: "the target-date fund's return runs from 9.4% at 30 to 6.52% at 64" },
      { expression: '25,000 grown 35 years', result: '404,933', after: "from today's balance" },
      { expression: '1 a month for 35 years', result: '2,129.44', after: 'per 1 a month' },
      { expression: '(2,884,209 - 404,933) / 2,129.44', result: '1,164', after: 'a month' },
      { expression: '1,164 x 12 / 104,000', result: '13.4%', after: 'of pay' },
      { heading: 'Every age' },
    ]);
    // Nominal mode leaves out the today's-dollars line.
    expect(savingsRateLines(m, 'nominal')).toHaveLength(lines.length - 1);
  });

  it('a custom return, part of the saving at each year start, a covered need and the cap', () => {
    const custom = savingsRateLines(
      savingsRateMarkers({ ...EXAMPLE, riskProfile: 'custom', yearStartSavings: 1464 }),
      'nominal'
    );
    expect(custom[0]).toMatchObject({ note: expect.stringContaining('the balance grows at 8% a year.') });
    expect(custom[4]).toEqual({ expression: '25,000 x 1.08^35', result: '369,634', after: "from today's balance" });
    expect(custom[5]).toMatchObject({ expression: '1 a month, 10% of it at each year start, for 35 years' });

    const covered = savingsRateLines(savingsRateMarkers({ ...EXAMPLE, startingBalance: 400000 }), 'nominal');
    expect(covered).toContainEqual({
      note: "6,478,931 from today's balance already covers the 2,884,209 need, so no further saving is needed",
    });

    const capped = savingsRateLines(
      savingsRateMarkers({ ...EXAMPLE, startingAge: 45, retirementAge: 55, targetIncome: 70000 }),
      'nominal'
    );
    expect(capped).toContainEqual({
      note: '12,712 a month x 12 is at least the whole 104,000 yearly pay, so the curve stops at 100%',
    });
  });
});
