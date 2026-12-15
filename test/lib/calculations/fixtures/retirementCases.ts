/**
 * Retirement engine inputs shared by the trace tests and the results-unchanged
 * test. `EXAMPLE` is the Marigold drawing's example: the default profile at age
 * 30 saving $1,220 a month (TDF, retire at 65, $41,000 a year, plan to 90,
 * Social Security at 67).
 */

import type { RetirementInputs } from '@/lib/calculations/retirement';

export const EXAMPLE: RetirementInputs = {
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

const CUSTOM: RetirementInputs = { ...EXAMPLE, riskProfile: 'custom' };

export const RETIREMENT_CASES: Readonly<Record<string, RetirementInputs>> = {
  /** On track (TDF): the drawing's figures. */
  example: EXAMPLE,
  /** Exceeding (TDF): retire early, conservative, coast; SS claimed at 70 after retirement. */
  exceedingTdf: { ...EXAMPLE, startingAge: 25, monthlySavings: 1540, socialSecurityAge: 70 },
  /** Exceeding, custom: ten years or less to retirement, so the enhanced-lifestyle scenario replaces early retirement; married joint; SS at 62 before retirement. */
  exceedingShortHorizon: {
    ...CUSTOM,
    startingAge: 55,
    retirementAge: 63,
    startingBalance: 2_500_000,
    monthlySavings: 3000,
    filingStatus: 'marriedJoint',
    socialSecurityAge: 62,
    socialSecurityBenefit: 36000,
  },
  /** Exceeding with a year-start part of the savings (coast keeps the share), effective tax rate set. */
  exceedingYearStart: {
    ...CUSTOM,
    startingAge: 35,
    startingBalance: 300_000,
    monthlySavings: 2500,
    yearStartSavings: 12000,
    effectiveTaxRate: 0.12,
  },
  /** On track, custom, head of household, own healthcare figure. */
  onTrackCustom: {
    ...CUSTOM,
    startingBalance: 40_000,
    monthlySavings: 1100,
    filingStatus: 'headOfHousehold',
    estimatedAnnualHealthcareCost: 9000,
  },
  /** Falling short (TDF): work longer, live on less, +$500, full solution; SS at 67 after a 62 retirement. */
  fallingTdf: {
    ...EXAMPLE,
    startingAge: 40,
    retirementAge: 62,
    startingBalance: 60_000,
    monthlySavings: 900,
    currentIncome: 90_000,
    incomeAmount: 90_000,
    incomePeriod: 'yearly',
  },
  /** Falling short, custom, married separate, effective tax rate set, healthcare multiplier 1.5. */
  fallingCustom: {
    ...CUSTOM,
    startingAge: 45,
    retirementAge: 65,
    targetIncome: 70_000,
    startingBalance: 80_000,
    monthlySavings: 800,
    filingStatus: 'marriedSeparate',
    effectiveTaxRate: 0.18,
    healthcareCostMultiplier: 1.5,
    socialSecurityAge: 62,
  },
  /** Runs out of money: tiny balance, high spending, SS claimed at 70 with retirement at 70. */
  runsOut: {
    ...CUSTOM,
    startingAge: 50,
    retirementAge: 60,
    lifeExpectancy: 95,
    targetIncome: 80_000,
    startingBalance: 20_000,
    monthlySavings: 300,
    socialSecurityAge: 70,
    socialSecurityBenefit: 20_000,
  },
  /** Retires at the claiming age (SS at retirement), own healthcare figure, TDF. */
  ssAtRetirement: {
    ...EXAMPLE,
    retirementAge: 67,
    socialSecurityAge: 67,
    estimatedAnnualHealthcareCost: 6000,
    monthlySavings: 1500,
  },
  /** No savings and nothing saved: zero projected balance, initial rate 0. */
  nothingSaved: {
    ...CUSTOM,
    startingBalance: 0,
    monthlySavings: 0,
    socialSecurityBenefit: 0,
  },
  /** Plan ends at retirement: no spending years. */
  noSpendingYears: { ...EXAMPLE, lifeExpectancy: 65 },
};
