/**
 * Type-Safe Test Data Factory
 * 
 * Generates complete, valid test data that matches production interfaces.
 * Root cause solution: Ensures all required fields are included and properly typed.
 */

import type { 
  PaycheckProfile, 
  IncomeData, 
  TaxData, 
  BenefitsData, 
  DebtData, 
  UserPreferences,
  EmployerBenefits,
  HSABenefits,
  IRAData
} from '@/lib/types'
import type { RetirementTrace } from '@/lib/calculations/retirementTrace'

/**
 * Complete DebtData factory with all required fields
 */
export function createDebtData(overrides: Partial<DebtData> = {}): DebtData {
  return {
    id: `debt-${Math.random().toString(36).substr(2, 9)}`,
    name: 'Credit Card',
    balance: 5000,
    interestRate: 0.18, // 18%
    minimumPayment: 150,
    extraPayment: 0,
    taxDeductible: false,
    ...overrides
  }
}

/**
 * Complete IncomeData factory
 */
export function createIncomeData(overrides: Partial<IncomeData> = {}): IncomeData {
  return {
    net: 4500,
    grossPaycheck: 3000,
    netPaycheck: 2250,
    frequency: 'bi-weekly',
    regularBonus: false,
    bonusAmount: 0,
    bonusFrequency: 'annual',
    monthlyGross: 6500,
    monthlyNet: 4500,
    gross: 78000,
    bonusExpected: 0,
    ...overrides
  }
}

/**
 * Complete TaxData factory
 */
export function createTaxData(overrides: Partial<TaxData> = {}): TaxData {
  return {
    federalBracket: 0.12, // 12% tax bracket
    state: 'CA',
    filingStatus: 'single',
    currentWithholding: {
      federal: 850,
      state: 300,
      fica: 497.25 // Social Security + Medicare
    },
    ...overrides
  }
}

/**
 * Complete EmployerBenefits factory
 */
export function createEmployerBenefits(overrides: Partial<EmployerBenefits> = {}): EmployerBenefits {
  return {
    available: true,
    matchPercent: 0.50, // 50% match
    matchLimit: 0.06, // Up to 6% of salary
    currentContribution: 0.06, // Contributing 6%
    contributionType: 'traditional', // Default to traditional
    traditionalContribution: 0.06, // Contributing 6% traditional
    rothContribution: 0.00, // No Roth contribution by default
    afterTaxAvailable: false, // Mega backdoor Roth
    currentYTD: 3600, // Year-to-date contributions
    ...overrides
  }
}

/**
 * Complete HSABenefits factory
 */
export function createHSABenefits(overrides: Partial<HSABenefits> = {}): HSABenefits {
  return {
    eligible: true,
    employerContribution: 500, // Annual employer contribution
    currentContribution: 200, // Monthly personal contribution
    currentYTD: 1200, // Year-to-date contributions
    coverageType: 'individual',
    investmentStrategy: false,
    ...overrides
  }
}

/**
 * Complete IRAData factory
 */
export function createIRAData(overrides: Partial<IRAData> = {}): IRAData {
  return {
    hasIRA: true,
    accountTypes: {
      traditional: true,
      roth: true
    },
    currentContributions: {
      traditional: 0, // Monthly contribution
      roth: 500 // Monthly contribution
    },
    currentBalances: {
      traditional: 12000,
      roth: 8000
    },
    ...overrides
  }
}

/**
 * Complete BenefitsData factory
 */
export function createBenefitsData(overrides: Partial<BenefitsData> = {}): BenefitsData {
  return {
    employer401k: createEmployerBenefits(overrides.employer401k),
    hsa: createHSABenefits(overrides.hsa),
    ira: createIRAData(overrides.ira),
    other: {
      fsaElection: 0,
      transitBenefits: 0,
      lifeInsurance: 25,
      ...(overrides.other || {})
    },
    ...overrides
  }
}

/**
 * Complete UserPreferences factory
 */
export function createUserPreferences(overrides: Partial<UserPreferences> = {}): UserPreferences {
  return {
    emergencyFundMonths: 3,
    currentEmergencyFund: 9000,
    emergencyFundAPY: 0.045, // 4.5% HYSA
    necessaryExpenses: 3000,
    funMoney: {
      min: 200,
      max: 500,
      current: 350
    },
    age: 28,
    isPeakEarnings: false,
    expectedRetirementBracket: 0.12, // 12% tax bracket in retirement
    riskTolerance: 'moderate',
    optimizationGoal: 'wealth_maximization',
    hasTaxableAccount: false,
    taxableAccountContribution: 0,
    ...(overrides.funMoney && { funMoney: { ...createUserPreferences().funMoney, ...overrides.funMoney } }),
    ...overrides
  }
}

/**
 * Complete PaycheckProfile factory with all required fields
 */
export function createPaycheckProfile(overrides: Partial<PaycheckProfile> = {}): PaycheckProfile {
  return {
    income: createIncomeData(overrides.income),
    taxes: createTaxData(overrides.taxes),
    benefits: createBenefitsData(overrides.benefits),
    debts: overrides.debts || [createDebtData()],
    preferences: createUserPreferences(overrides.preferences),
    version: '2.0',
    lastUpdated: Date.now(),
    source: 'user_input',
    ...overrides
  }
}

/**
 * A structurally valid retirement trace for tests that build RetirementResults
 * by hand: one saving year, one spending year, no scenarios and no save-more reruns.
 */
export function createRetirementTrace(overrides: Partial<RetirementTrace> = {}): RetirementTrace {
  const monteCarlo = { runs: 1000, successes: 1000, successProbability: 1, seed: 1 }
  const afterTax = { annual: 40000, taxRate: 0.1, taxRateSource: 'entered' as const, monthly: 3000 }
  return {
    startingAge: 64,
    retirementAge: 65,
    lifeExpectancy: 66,
    yearsSaving: 1,
    yearsSpending: 1,
    inflationRate: 0,
    riskProfile: 'custom',
    startingBalance: 1_000_000,
    monthlySavings: 0,
    schedule: { monthly: 0, yearStart: 0 },
    currentIncome: 0,
    targetIncome: 40000,
    inflationFactor: 1,
    inflatedTargetIncome: 40000,
    withdrawalRate: 0.04,
    requiredBalance: 1_000_000,
    projection: {
      kind: 'custom',
      accumulationReturn: 0,
      months: 12,
      startingBalanceGrowth: 1_000_000,
      contributionGrowth: 0,
      projectedBalance: 1_000_000,
    },
    projectedBalance: 1_000_000,
    balanceGap: 0,
    balanceRatio: 1,
    status: 'onTrack',
    initialWithdrawal: { numerator: 40000, denominator: 1_000_000, rate: 0.04 },
    monteCarlo: { ...monteCarlo, years: [{ age: 65, meanReturn: 0, volatility: 0 }] },
    afterTax,
    socialSecurity: {
      included: true,
      baseBenefit: 0,
      fullRetirementAge: 67,
      claimingAge: 67,
      factor: 1,
      adjustedBenefit: 0,
      choices: [],
    },
    healthcare: { source: 'own', baseCost: 0, multiplier: 1, inflationRate: 0, ageStepFrom: 65, ageStep: 0.02 },
    scenarios: [],
    saveMore: [],
    rows: [
      { age: 64, yearsFromNow: 0, phase: 'start', returnUsed: null, contribution: null, withdrawal: null, balance: 1_000_000 },
      { age: 65, yearsFromNow: 1, phase: 'saving', returnUsed: 0, contribution: 0, withdrawal: null, balance: 1_000_000 },
      {
        age: 66,
        yearsFromNow: 2,
        phase: 'spending',
        returnUsed: 0,
        contribution: null,
        withdrawal: { incomeNeed: 40000, healthcare: 0, socialSecurity: 0, net: 40000 },
        balance: 960_000,
      },
    ],
    keyPoints: {
      retirement: { age: 65, balance: 1_000_000 },
      socialSecurityStartAge: null,
      end: { age: 66, balance: 960_000 },
      depletionAge: null,
    },
    ...overrides,
  }
}
