/**
 * Priorities' answers, read from the shared profile, and how they become
 * engine inputs. Every answer lives in the profile (./writes.ts makes the
 * writes); only the on-track share is this page's own setting. Pure.
 */

import type { PrioritiesInputs } from '@/lib/calculations/priorities';
import type { RetirementInputs } from '@/lib/calculations/retirement';
import { estimateSocialSecurityBenefit } from '@/lib/calculations/socialSecurityEstimate';
import type { Get } from '@/lib/fields/types';
import { investedBalance } from '@/lib/profile/accounts';
import { derivedTargetRetirementIncome } from '@/lib/profile/derived';
import { DEFAULT_ON_TRACK_AT } from '@/lib/constants/priorities';
import {
  balanceOf,
  balanceTarget,
  debtTarget,
  emergencyFundBalance,
  emergencyTarget,
  highInterestDebt,
  iraMonthly,
  payAYear,
  plan401kMonthly,
} from './writes';

export interface PrioritiesValues {
  age: number;
  pay: number;
  retireAt: number;
  balance401k: number;
  plan401kMonthly: number;
  matchUpTo: number;
  balanceIra: number;
  iraMonthly: number;
  balanceTaxable: number;
  taxableMonthly: number;
  mustPayMonthly: number;
  emergencyFund: number;
  highInterestDebt: number;
  debtRate: number;
  /** Everything invested outside the emergency fund, every account kind. */
  saved: number;
}

/** Answers this page cannot write because several rows hold them; they are edited on the pages that list the rows. */
export interface PrioritiesLocks {
  balance401k: boolean;
  balanceIra: boolean;
  balanceTaxable: boolean;
  emergencyFund: boolean;
  highInterestDebt: boolean;
}

const num = (value: unknown, fallback = 0): number =>
  typeof value === 'number' && Number.isFinite(value) ? value : fallback;

export function readValues(get: Get): PrioritiesValues {
  const debt = highInterestDebt(get);
  return {
    age: num(get('person.age'), 30),
    pay: payAYear(get),
    retireAt: num(get('person.retirementAge'), 65),
    balance401k: balanceOf(get, '401k'),
    plan401kMonthly: Math.round(plan401kMonthly(get)),
    matchUpTo: get('workplace.has401k') === true ? num(get('workplace.matchLimit')) : 0,
    balanceIra: balanceOf(get, 'ira'),
    iraMonthly: iraMonthly(get),
    balanceTaxable: balanceOf(get, 'taxable'),
    taxableMonthly: num(get('investing.taxableMonthlyContribution')),
    mustPayMonthly: num(get('spending.necessaryMonthly')),
    emergencyFund: emergencyFundBalance(get),
    highInterestDebt: debt.balance,
    debtRate: debt.rate,
    saved: investedBalance(get),
  };
}

export function readLocks(get: Get): PrioritiesLocks {
  return {
    balance401k: balanceTarget(get, '401k') === null,
    balanceIra: balanceTarget(get, 'ira') === null,
    balanceTaxable: balanceTarget(get, 'taxable') === null,
    emergencyFund: emergencyTarget(get) === null,
    highInterestDebt: debtTarget(get) === null,
  };
}

/** Why an answer set cannot run, or null. */
export function valuesError(values: PrioritiesValues): string | null {
  if (values.retireAt <= values.age) return 'Set retire at above your age to see the answer.';
  if (values.pay <= 0) return 'Add your pay to see the answer.';
  return null;
}

/**
 * Engine inputs: the profile's retirement run with these answers laid over
 * it. Social Security is in, from the profile's own figure or the estimate
 * from pay; the spending target follows must-pay costs as the profile's
 * typical value does, unless the profile holds a typed target.
 */
export function prioritiesInputs(get: Get, base: RetirementInputs, values: PrioritiesValues, onTrackAt: number): PrioritiesInputs {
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
    matchRatio: get('workplace.matchPercent') === undefined ? 1 : num(get('workplace.matchPercent'), 1),
    mustPayMonthly: values.mustPayMonthly,
    emergencyFund: values.emergencyFund,
    emergencyMonths: num(get('cash.targetMonths'), 3),
    highInterestDebt: values.highInterestDebt,
    debtRate: values.debtRate,
    onTrackAt,
    retirement,
  };
}

/** The engine inputs for the profile as it stands, at the default on-track share (Home's tile). */
export function profilePrioritiesInputs(get: Get, base: RetirementInputs): PrioritiesInputs {
  return prioritiesInputs(get, base, readValues(get), DEFAULT_ON_TRACK_AT);
}
