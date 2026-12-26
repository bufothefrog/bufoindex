/**
 * Priorities' answers and how they become engine inputs. The prototype
 * keeps its answers on the page, seeded from the shared profile, and writes
 * nothing back. Pure.
 */

import { HIGH_INTEREST_THRESHOLD } from '@/lib/calculations/contributionLimits';
import type { PrioritiesInputs } from '@/lib/calculations/priorities';
import type { RetirementInputs } from '@/lib/calculations/retirement';
import { estimateSocialSecurityBenefit } from '@/lib/calculations/socialSecurityEstimate';
import { CREDIT_CARD_APR, DEFAULT_ON_TRACK_AT } from '@/lib/constants/priorities';
import type { Get } from '@/lib/fields/types';
import { investedBalance } from '@/lib/profile/accounts';
import { derivedTargetRetirementIncome } from '@/lib/profile/derived';
import type { DebtRow } from '@/lib/profile/types';
import { yearlyGrossPay } from '@/lib/calculators/retirement/income';

export interface PrioritiesValues {
  age: number;
  pay: number;
  saved: number;
  /** Put in the workplace 401(k) a month. */
  plan401kMonthly: number;
  matchUpTo: number;
  iraMonthly: number;
  taxableMonthly: number;
  mustPayMonthly: number;
  emergencyFund: number;
  highInterestDebt: number;
  debtRate: number;
  onTrackAt: number;
  retireAt: number;
}

const num = (value: unknown, fallback = 0): number =>
  typeof value === 'number' && Number.isFinite(value) ? value : fallback;

/** Debts at or above the high-interest line: their total and balance-weighted rate (the G.19 card rate when none). */
export function highInterestDebt(debts: readonly DebtRow[]): { balance: number; rate: number } {
  const high = debts.filter((d) => d.interestRate >= HIGH_INTEREST_THRESHOLD && d.balance > 0);
  const balance = high.reduce((sum, d) => sum + d.balance, 0);
  if (balance <= 0) return { balance: 0, rate: CREDIT_CARD_APR };
  return { balance, rate: high.reduce((sum, d) => sum + d.balance * d.interestRate, 0) / balance };
}

/** The page's first answers, read from the shared profile. */
export function seedValues(get: Get): PrioritiesValues {
  const debt = highInterestDebt((get('debts') as DebtRow[] | undefined) ?? []);
  const has401k = get('workplace.has401k') !== false;
  const pay = num(yearlyGrossPay(get));
  const rate401k = num(get('workplace.contributionPercent')) + num(get('workplace.rothContributionPercent'));
  return {
    age: num(get('person.age'), 30),
    pay,
    saved: num(investedBalance(get)),
    plan401kMonthly: has401k ? Math.round((rate401k * pay) / 12) : 0,
    matchUpTo: has401k ? num(get('workplace.matchLimit')) : 0,
    iraMonthly:
      (get('ira.traditional') === true ? num(get('ira.traditionalMonthly')) : 0) +
      (get('ira.roth') === true ? num(get('ira.rothMonthly')) : 0),
    taxableMonthly: num(get('investing.taxableMonthlyContribution')),
    mustPayMonthly: num(get('spending.necessaryMonthly')),
    emergencyFund: num(get('cash.emergencyFundBalance')),
    highInterestDebt: debt.balance,
    debtRate: debt.rate,
    onTrackAt: DEFAULT_ON_TRACK_AT,
    retireAt: num(get('person.retirementAge'), 65),
  };
}

/** Why an answer set cannot run, or null. */
export function valuesError(values: PrioritiesValues): string | null {
  if (values.retireAt <= values.age) return 'Set retire at above your age to see the answer.';
  if (values.pay <= 0) return 'Add your pay to see the answer.';
  return null;
}

/**
 * Engine inputs: the profile's retirement run with this page's answers laid
 * over it. Social Security is in, from the profile's own figure or the
 * estimate from pay; the spending target follows must-pay costs as the
 * profile's typical value does, unless the profile holds a typed target.
 */
export function prioritiesInputs(get: Get, base: RetirementInputs, values: PrioritiesValues): PrioritiesInputs {
  const typedTarget = ((get('provided') as string[] | undefined) ?? []).includes('spending.targetRetirementIncome');
  const benefit = get('retirementIncome.socialSecurityBenefit');
  const retirement: RetirementInputs = {
    ...base,
    startingAge: values.age,
    retirementAge: values.retireAt,
    startingBalance: values.saved,
    currentIncome: values.pay,
    incomeAmount: values.pay,
    incomePeriod: 'yearly',
    necessaryMonthlyExpenses: values.mustPayMonthly,
    targetIncome: typedTarget
      ? base.targetIncome
      : derivedTargetRetirementIncome(values.mustPayMonthly, num(get('spending.funMoneyMin')), num(get('spending.funMoneyMax'))),
    includeSocialSecurity: true,
    socialSecurityBenefit: typeof benefit === 'number' ? benefit : estimateSocialSecurityBenefit(values.pay),
  };
  return {
    pay: values.pay,
    saved: values.saved,
    yourPerYear: values.plan401kMonthly * 12,
    otherPerYear: (values.iraMonthly + values.taxableMonthly) * 12,
    matchUpTo: values.matchUpTo,
    matchRatio: has(get('workplace.matchPercent')) ? num(get('workplace.matchPercent')) : 1,
    mustPayMonthly: values.mustPayMonthly,
    emergencyFund: values.emergencyFund,
    emergencyMonths: num(get('cash.targetMonths'), 3),
    highInterestDebt: values.highInterestDebt,
    debtRate: values.debtRate,
    onTrackAt: values.onTrackAt,
    retirement,
  };
}

function has(value: unknown): boolean {
  return typeof value === 'number' && Number.isFinite(value);
}
