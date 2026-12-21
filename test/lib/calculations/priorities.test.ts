import { describe, expect, it } from 'vitest';
import {
  calculatePriorities,
  choreTraces,
  debtTrace,
  emergencyTrace,
  guideRate,
  matchTrace,
  matchedRate,
  savingTrace,
  type PrioritiesInputs,
} from '@/lib/calculations/priorities';
import { calculateRetirementAnalysis, type RetirementInputs } from '@/lib/calculations/retirement';
import { SEARCH_STEP } from '@/lib/constants/priorities';

// The default profile's retirement run, written out so this test reads no profile.
const RETIREMENT: RetirementInputs = {
  startingAge: 25,
  retirementAge: 65,
  lifeExpectancy: 90,
  targetIncome: 41000,
  startingBalance: 25000,
  currentIncome: 104000,
  incomeAmount: 104000,
  incomePeriod: 'yearly',
  monthlySavings: 0,
  yearStartSavings: 0,
  necessaryMonthlyExpenses: 3000,
  accumulationReturn: 0.08,
  retirementReturn: 0.06,
  inflationRate: 0.03,
  socialSecurityAge: 67,
  includeSocialSecurity: true,
  socialSecurityBenefit: 40359,
  healthcareCostMultiplier: 1,
  volatility: 0.15,
  filingStatus: 'single',
  state: 'CA',
  riskProfile: 'tdf',
  effectiveTaxRate: null,
  estimatedAnnualHealthcareCost: null,
};

function inputs(overrides: Partial<PrioritiesInputs> = {}): PrioritiesInputs {
  return {
    pay: 104000,
    saved: 25000,
    yourPerYear: 2080,
    otherPerYear: 0,
    matchUpTo: 0.04,
    matchRatio: 1,
    mustPayMonthly: 3000,
    emergencyFund: 2000,
    emergencyMonths: 3,
    highInterestDebt: 5000,
    debtRate: 0.2236,
    onTrackAt: 0.8,
    retirement: RETIREMENT,
    ...overrides,
  };
}

const chanceAt = (rate: number) =>
  calculateRetirementAnalysis({ ...RETIREMENT, monthlySavings: (104000 * rate) / 12 }).trace.monteCarlo.successProbability;

describe('matchTrace', () => {
  it('prices the missed match: (4% - 2%) x 1 x $104,000 = $2,080 a year', () => {
    const m = matchTrace(104000, 0.02, 0.04, 1);
    expect(m.matchedRate).toBeCloseTo(0.02, 10);
    expect(m.missedRate).toBeCloseTo(0.02, 10);
    expect(m.missedPerYear).toBeCloseTo(2080, 6);
    expect(m.fullPerMonth).toBeCloseTo(346.6667, 3); // 4% x $104,000 / 12
  });
  it('misses nothing at or above the cap, and scales by the ratio', () => {
    expect(matchTrace(104000, 0.06, 0.04, 1).missedPerYear).toBe(0);
    expect(matchedRate(0.06, 0.06, 0.5)).toBeCloseTo(0.03, 10);
    expect(matchTrace(100000, 0.02, 0.06, 0.5).missedPerYear).toBeCloseTo(2000, 6);
  });
});

describe('debt, emergency and chores', () => {
  it('debt costs $5,000 x 22.36% = $1,118 a year', () => {
    expect(debtTrace(5000, 0.2236).interestPerYear).toBeCloseTo(1118, 6);
  });
  it('emergency fund: 3 x $3,000 = $9,000 target, $7,000 short with $2,000', () => {
    expect(emergencyTrace(3000, 2000, 3)).toEqual({ months: 3, target: 9000, have: 2000, short: 7000 });
    expect(emergencyTrace(3000, 12000, 3).short).toBe(0);
  });
  it('chores on $25,000: fees $75, rebalancing $0 to $35, placement $0 to $150 a year', () => {
    const [fees, rebalancing, placement] = choreTraces(25000);
    expect(fees.perYearHigh).toBeCloseTo(75, 6);
    expect(rebalancing.perYearHigh).toBeCloseTo(35, 6);
    expect(placement.perYearLow).toBe(0);
    expect(placement.perYearHigh).toBeCloseTo(150, 6);
  });
  it("Fidelity's table: 15% at 22 and 25, 18% at 31, 23% at 35, none at 40", () => {
    expect(guideRate(22)).toBe(0.15);
    expect(guideRate(25)).toBe(0.15);
    expect(guideRate(31)).toBe(0.18);
    expect(guideRate(35)).toBe(0.23);
    expect(guideRate(40)).toBeNull();
  });
});

describe('savingTrace', () => {
  it('finds the lowest rate in half-point steps whose runs reach 80%', () => {
    const s = savingTrace(inputs(), 2080); // $2,080 yours + $2,080 match = 4% of $104,000
    expect(s.chance).toBeLessThan(0.8);
    expect(s.neededRate).not.toBeNull();
    const needed = s.neededRate as number;
    expect(chanceAt(needed)).toBeGreaterThanOrEqual(0.8);
    expect(chanceAt(needed - SEARCH_STEP)).toBeLessThan(0.8);
    expect(s.extraPerYear).toBeCloseTo((needed - 0.04) * 104000, 6);
    expect(s.neededChance).toBe(chanceAt(needed));
  });
  it('counts IRA and taxable dollars in the rate: ($2,080 + $2,080 + $6,240) / $104,000 = 10%', () => {
    expect(savingTrace(inputs({ otherPerYear: 6240 }), 2080).totalRate).toBeCloseTo(0.1, 10);
  });
  it('needs nothing once on track', () => {
    const s = savingTrace(inputs({ yourPerYear: 8320, otherPerYear: 4160 }), 4160); // 16% of pay
    expect(s.chance).toBeGreaterThanOrEqual(0.8);
    expect(s.neededRate).toBeNull();
    expect(s.extraPerYear).toBeNull();
  });
  it('calls it out of reach when even 60% of pay falls short', () => {
    const s = savingTrace(inputs({ retirement: { ...RETIREMENT, targetIncome: 5_000_000 } }), 2080);
    expect(s.outOfReach).toBe(true);
    expect(s.neededRate).toBeNull();
  });
});

describe('calculatePriorities', () => {
  it('puts the match first and the rest next, in the paycheck order', () => {
    const t = calculatePriorities(inputs());
    expect(t.first).toBe('match');
    expect(t.levers.map((l) => [l.id, l.state])).toEqual([
      ['match', 'now'],
      ['debt', 'next'],
      ['emergency', 'next'],
      ['saving', 'next'],
    ]);
    expect(t.levers[0].perYear).toBeCloseTo(2080, 6);
    expect(t.levers[1].perYear).toBeCloseTo(1118, 6);
    expect(t.levers[2].perYear).toBeNull();
    expect(t.saving.totalRate).toBeCloseTo(0.04, 10);
    expect(t.yourRate).toBeCloseTo(0.02, 10);
  });
  it('moves to the next open lever when one is done, and none when all are', () => {
    expect(calculatePriorities(inputs({ yourPerYear: 4160 })).first).toBe('debt');
    const done = calculatePriorities(inputs({ yourPerYear: 4160, otherPerYear: 4160, highInterestDebt: 0, emergencyFund: 9000 }));
    expect(done.first).toBeNull();
    expect(done.levers.every((l) => l.state === 'done')).toBe(true);
  });
});
