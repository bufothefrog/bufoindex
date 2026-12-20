/**
 * The empty start of a guided calculator's "What you have": a visitor on
 * their first pass is asked for their accounts one by one instead of being
 * shown the example ones. Pure: it reads the profile through a Get and
 * returns writes; the page applies them. Paycheck and Retirement share it,
 * because both read the shared profile's accounts.
 */

import { writeAccounts } from '@/lib/calculators/portfolio/accountWrites';
import { ACCOUNT_PATHS, isAnswered, monthlyInvestingAuto } from '@/lib/profile/accounts';
import type { Get, Write } from '@/lib/fields/types';

/** Every profile path the empty start clears; any of them answered means the accounts are the visitor's own. */
export const ACCOUNT_ANSWER_PATHS: readonly string[] = [
  'workplace.has401k',
  'workplace.matchPercent',
  'workplace.matchLimit',
  'workplace.contributionPercent',
  'hsa.eligible',
  'hsa.monthlyContribution',
  'hsa.employerAnnualContribution',
  'ira.traditional',
  'ira.roth',
  'ira.traditionalMonthly',
  'ira.rothMonthly',
  'investing.taxableMonthlyContribution',
  'cash.emergencyFundBalance',
  'debts',
  ACCOUNT_PATHS.accounts,
  ACCOUNT_PATHS.holdings,
];

/** True when the visitor answered any account question, on any page: their accounts are not the examples. */
export function accountsAnswered(get: Get): boolean {
  return ACCOUNT_ANSWER_PATHS.some((path) => isAnswered(get, path));
}

export interface EmptyAccountsOptions {
  /**
   * Keeps the monthly saving the visitor saw: while it is Auto (the sum of
   * the contributions this clears), it is set to that sum first.
   */
  keepMonthlySaving?: boolean;
}

/**
 * The writes that empty the example accounts: no 401(k), HSA or IRA (their
 * amounts and the match at 0, so an added one starts at 0), no taxable
 * investing, an emergency fund of $0, no debts and no portfolio accounts
 * (their holdings with them). Each write marks its path answered.
 */
export function emptyAccountsWrites(get: Get, { keepMonthlySaving = false }: EmptyAccountsOptions = {}): Write[] {
  const saving = get('investing.monthlyContribution');
  const keep = keepMonthlySaving && typeof saving !== 'number';
  return [
    ...(keep ? [{ path: 'investing.monthlyContribution', value: monthlyInvestingAuto(get) }] : []),
    { path: 'workplace.has401k', value: false },
    { path: 'workplace.matchPercent', value: 0 },
    { path: 'workplace.matchLimit', value: 0 },
    { path: 'workplace.contributionPercent', value: 0 },
    { path: 'hsa.eligible', value: false },
    { path: 'hsa.monthlyContribution', value: 0 },
    { path: 'hsa.employerAnnualContribution', value: 0 },
    { path: 'ira.traditional', value: false },
    { path: 'ira.roth', value: false },
    { path: 'ira.traditionalMonthly', value: 0 },
    { path: 'ira.rothMonthly', value: 0 },
    { path: 'investing.taxableMonthlyContribution', value: 0 },
    { path: 'cash.emergencyFundBalance', value: 0 },
    { path: 'debts', value: [] },
    ...writeAccounts(get, []),
    // writeAccounts writes holdings only when they change; an empty list is always answered.
    { path: ACCOUNT_PATHS.holdings, value: [] },
  ];
}
