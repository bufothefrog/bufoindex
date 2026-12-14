/**
 * Paycheck engine inputs shared by the trace tests and the results-unchanged
 * test. `example` is the Marigold artboard's example (age 30, match 50% up to
 * 6%, 4% contribution, HSA eligible, Roth IRA $200 a month).
 */

import type { DebtData, PaycheckProfile } from '@/lib/types';

export const EXAMPLE: PaycheckProfile = {
  income: {
    grossPaycheck: 4000,
    netPaycheck: 2550,
    frequency: 'bi-weekly',
    regularBonus: false,
    bonusAmount: 0,
    bonusFrequency: 'annual',
    monthlyGross: 8666.666666666666,
    monthlyNet: 5525,
    gross: 8666.666666666666,
    net: 5525,
    bonusExpected: 0,
  },
  taxes: {
    federalBracket: 0.22,
    state: 'CA',
    filingStatus: 'single',
    currentWithholding: { federal: 800, state: 200, fica: 382 },
  },
  benefits: {
    employer401k: {
      available: true,
      matchPercent: 0.5,
      matchLimit: 0.06,
      currentContribution: 0.04,
      contributionType: 'traditional',
      traditionalContribution: 0.04,
      rothContribution: 0,
      afterTaxAvailable: false,
      currentYTD: 0,
    },
    hsa: {
      eligible: true,
      employerContribution: 0,
      currentContribution: 0,
      currentYTD: 0,
      coverageType: 'individual',
      investmentStrategy: false,
    },
    ira: {
      hasIRA: true,
      accountTypes: { traditional: false, roth: true },
      currentContributions: { traditional: 0, roth: 200 },
      currentBalances: { traditional: 0, roth: 0 },
    },
    other: { fsaElection: 0, transitBenefits: 0, lifeInsurance: 0 },
  },
  debts: [],
  preferences: {
    emergencyFundMonths: 3,
    currentEmergencyFund: 9000,
    emergencyFundAPY: 0.04,
    necessaryExpenses: 3000,
    funMoney: { min: 300, max: 600, current: 450 },
    age: 30,
    hasTaxableAccount: true,
    taxableAccountContribution: 500,
    investedBalance: 25000,
    isPeakEarnings: false,
    expectedRetirementBracket: 0.12,
    riskTolerance: 'moderate',
    optimizationGoal: 'balanced',
  },
  version: '1.0',
  lastUpdated: 0,
  source: 'user_input',
};

type Overrides = {
  income?: Partial<PaycheckProfile['income']>;
  taxes?: Partial<PaycheckProfile['taxes']>;
  employer401k?: Partial<PaycheckProfile['benefits']['employer401k']>;
  hsa?: Partial<PaycheckProfile['benefits']['hsa']>;
  iraContributions?: { traditional: number; roth: number };
  debts?: DebtData[];
  preferences?: Partial<PaycheckProfile['preferences']>;
};

/** The example with some leaves replaced. */
export function exampleWith(o: Overrides): PaycheckProfile {
  return {
    ...EXAMPLE,
    income: { ...EXAMPLE.income, ...o.income },
    taxes: { ...EXAMPLE.taxes, ...o.taxes },
    benefits: {
      ...EXAMPLE.benefits,
      employer401k: { ...EXAMPLE.benefits.employer401k, ...o.employer401k },
      hsa: { ...EXAMPLE.benefits.hsa, ...o.hsa },
      ira: {
        ...EXAMPLE.benefits.ira,
        currentContributions: o.iraContributions ?? EXAMPLE.benefits.ira.currentContributions,
      },
    },
    debts: o.debts ?? EXAMPLE.debts,
    preferences: { ...EXAMPLE.preferences, ...o.preferences },
  };
}

export const CARD_24: DebtData = {
  id: 'card',
  name: 'Card',
  balance: 5000,
  interestRate: 0.24,
  minimumPayment: 150,
  extraPayment: 0,
  taxDeductible: false,
};

export const CAR_5: DebtData = {
  id: 'car',
  name: 'Car loan',
  balance: 12000,
  interestRate: 0.05,
  minimumPayment: 300,
  extraPayment: 100,
  taxDeductible: false,
};

/** Varied situations; the names are stable keys of the baseline fixture. */
export const PAYCHECK_CASES: Readonly<Record<string, PaycheckProfile>> = {
  example: EXAMPLE,
  highInterestDebt: exampleWith({ debts: [CAR_5, CARD_24] }),
  emergencyShort: exampleWith({
    preferences: { currentEmergencyFund: 2000, emergencyFundMonths: 6, emergencyFundAPY: 0.01 },
  }),
  incomeShortfall: exampleWith({ preferences: { necessaryExpenses: 6000 } }),
  no401k: exampleWith({
    employer401k: { available: false, currentContribution: 0, traditionalContribution: 0 },
    hsa: { coverageType: 'family', employerContribution: 1000, currentContribution: 100 },
    iraContributions: { traditional: 100, roth: 0 },
    preferences: { age: 56 },
  }),
  highEarnerMega: exampleWith({
    income: { grossPaycheck: 12000, netPaycheck: 7000 },
    taxes: { federalBracket: 0.35, filingStatus: 'marriedJoint' },
    employer401k: { afterTaxAvailable: true, currentContribution: 0.1, traditionalContribution: 0.1 },
    preferences: { age: 61, isPeakEarnings: true, expectedRetirementBracket: 0.22, necessaryExpenses: 8000, currentEmergencyFund: 30000 },
  }),
  weeklySplitPhaseout: exampleWith({
    income: { frequency: 'weekly', grossPaycheck: 3000, netPaycheck: 1900 },
    employer401k: {
      contributionType: 'split',
      currentContribution: 0.06,
      traditionalContribution: 0.03,
      rothContribution: 0.03,
    },
    preferences: { age: 52, necessaryExpenses: 4000, currentEmergencyFund: 20000 },
  }),
  monthlyFullMatchExcessCash: exampleWith({
    income: { frequency: 'monthly', grossPaycheck: 7000, netPaycheck: 5000 },
    employer401k: { matchPercent: 1, matchLimit: 0.04, currentContribution: 0, traditionalContribution: 0 },
    hsa: { eligible: false },
    preferences: { currentEmergencyFund: 50000, riskTolerance: 'optimizer', age: 27 },
  }),
  semiMonthlyMaxed: exampleWith({
    income: { frequency: 'semi-monthly', grossPaycheck: 6000, netPaycheck: 3600 },
    employer401k: { currentContribution: 0.25, traditionalContribution: 0.25 },
    hsa: { currentContribution: 400 },
    iraContributions: { traditional: 0, roth: 625 },
    preferences: { age: 40 },
  }),
  zeroExpensesFunInverted: exampleWith({
    preferences: { necessaryExpenses: 0, currentEmergencyFund: 0, funMoney: { min: 500, max: 200, current: 300 } },
  }),
  rothMatchRoth401k: exampleWith({
    employer401k: { contributionType: 'roth', currentContribution: 0.02, traditionalContribution: 0, rothContribution: 0.02 },
    taxes: { federalBracket: 0.12 },
    preferences: { age: 25, currentEmergencyFund: 4000 },
  }),
};
