/**
 * Retirement bindings: which profile
 * value feeds each RetirementInputs leaf. The golden fixture in
 * test/lib/calculators/retirement/bindings.test.ts pins the result. Pure.
 *
 * Five leaves are derived:
 *
 * - Income. The engine takes an amount and a period (incomeAmount,
 *   incomePeriod) and the annual figure (currentIncome); the profile holds the
 *   gross pay per paycheck and the pay frequency (O11, ./income.ts).
 * - Social Security benefit. The profile leaf is null on Auto; the engine
 *   gets the estimate from pay then (./socialSecurity.ts).
 * - Starting balance: the invested total of the account list, the
 *   emergency fund left out (investedBalance in lib/profile/accounts.ts).
 * - Monthly savings: the Custom monthly investing figure, or on Auto the
 *   sum of the normal contributions (monthlyInvesting).
 * - Year-start savings: of that total, the dollars per year paid once at the
 *   start of each year (yearStartInvesting); 0 on Custom. The one reader of
 *   the timing leaves.
 */

import type { RetirementInputs } from '@/lib/calculations/retirement';
import type { Binding } from '@/lib/fields/binding';
import {
  ACCOUNTS,
  AGE,
  FILING_STATUS,
  MONTHLY_INVESTING,
  NECESSARY_MONTHLY,
  RETIREMENT_AGE,
  STATE,
} from '@/lib/fields/shared';
import { investedBalance, monthlyInvesting, yearStartInvesting } from '@/lib/profile/accounts';
import { GROSS_PATH, incomeEntry, yearlyGrossPay } from './income';
import { SOCIAL_SECURITY_BENEFIT_PATH, resolveSocialSecurityBenefit } from './socialSecurity';

export const RETIREMENT_BINDINGS: readonly Binding<RetirementInputs>[] = [
  { profile: AGE.path, engine: 'startingAge' },
  { profile: RETIREMENT_AGE.path, engine: 'retirementAge' },
  { profile: 'person.lifeExpectancy', engine: 'lifeExpectancy' },
  { profile: 'spending.targetRetirementIncome', engine: 'targetIncome' },
  { engine: 'startingBalance', read: investedBalance, errorPath: ACCOUNTS.path },
  {
    engine: 'currentIncome',
    read: yearlyGrossPay,
    errorPath: GROSS_PATH,
  },
  {
    engine: 'incomeAmount',
    read: (get) => incomeEntry(get).amount,
    errorPath: GROSS_PATH,
  },
  { engine: 'incomePeriod', read: (get) => incomeEntry(get).period },
  { engine: 'monthlySavings', read: monthlyInvesting, errorPath: MONTHLY_INVESTING.path },
  { engine: 'yearStartSavings', read: yearStartInvesting, errorPath: MONTHLY_INVESTING.path },
  { profile: NECESSARY_MONTHLY.path, engine: 'necessaryMonthlyExpenses' },
  { profile: 'assumptions.retirement.accumulationReturn', engine: 'accumulationReturn' },
  { profile: 'assumptions.retirement.retirementReturn', engine: 'retirementReturn' },
  { profile: 'assumptions.retirement.inflationRate', engine: 'inflationRate' },
  { profile: 'retirementIncome.socialSecurityAge', engine: 'socialSecurityAge' },
  { profile: 'retirementIncome.includeSocialSecurity', engine: 'includeSocialSecurity' },
  {
    engine: 'socialSecurityBenefit',
    read: resolveSocialSecurityBenefit,
    errorPath: SOCIAL_SECURITY_BENEFIT_PATH,
  },
  { profile: 'assumptions.retirement.healthcareCostMultiplier', engine: 'healthcareCostMultiplier' },
  { profile: 'assumptions.retirement.volatility', engine: 'volatility' },
  { profile: FILING_STATUS.path, engine: 'filingStatus' },
  { profile: STATE.path, engine: 'state' },
  { profile: 'assumptions.retirement.riskProfile', engine: 'riskProfile' },
  { profile: 'assumptions.retirement.effectiveTaxRate', engine: 'effectiveTaxRate' },
  { profile: 'retirementIncome.annualHealthcareCost', engine: 'estimatedAnnualHealthcareCost' },
];

/**
 * Engine leaves with no profile home of their own, and why. Each is still
 * computed by a derived binding above, never left at the engine base.
 */
export const RETIREMENT_ENGINE_ONLY: Readonly<Record<string, string>> = {
  currentIncome: 'The annual income, derived from income.grossPerPaycheck and income.frequency.',
  incomeAmount: 'The amount for incomePeriod, derived from income.grossPerPaycheck and income.frequency.',
  incomePeriod: 'Derived from income.frequency; weekly pay enters as a yearly amount.',
  startingBalance: 'Derived: the invested total of portfolio.accounts, the emergency fund left out (investedBalance).',
  monthlySavings: 'Derived: investing.monthlyContribution when Custom, else the normal contributions (monthlyInvesting).',
  yearStartSavings: 'Derived: the parts paid once a year at the start (yearStartInvesting).',
};
