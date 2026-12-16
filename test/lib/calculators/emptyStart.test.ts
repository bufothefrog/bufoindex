/**
 * The empty start of "What you have": which profiles still hold the example
 * accounts, and the writes that empty them on every page at once.
 */

import { describe, expect, it } from 'vitest';
import { accountsAnswered, emptyAccountsWrites } from '@/lib/calculators/emptyStart';
import { accountRows } from '@/lib/calculators/paycheck/accountRows';
import { makeGet } from '@/lib/fields/paths';
import type { Write } from '@/lib/fields/types';
import { applyProfileWrites, getDefaultFinancialProfile } from '@/lib/profile/defaults';
import { investedBalance, monthlyInvesting } from '@/lib/profile/accounts';
import { withDerivedValues } from '@/lib/profile/derived';
import type { FinancialProfile } from '@/lib/profile/types';

/** The profile after the writes, each marked answered as the profile store does. */
function after(writes: Write[], start: FinancialProfile = getDefaultFinancialProfile()): FinancialProfile {
  const { profile, accepted } = applyProfileWrites(start, writes);
  return { ...profile, provided: [...start.provided, ...accepted] };
}
const getOf = (profile: FinancialProfile) => makeGet(withDerivedValues(profile));

describe('accountsAnswered', () => {
  it('is false for the default profile and for answers that are not about accounts', () => {
    expect(accountsAnswered(getOf(getDefaultFinancialProfile()))).toBe(false);
    expect(accountsAnswered(getOf(after([{ path: 'person.age', value: 40 }, { path: 'spending.necessaryMonthly', value: 2500 }])))).toBe(false);
  });

  it('is true once any account question is answered, on any page', () => {
    expect(accountsAnswered(getOf(after([{ path: 'ira.roth', value: true }])))).toBe(true);
    expect(accountsAnswered(getOf(after([{ path: 'debts', value: [] }])))).toBe(true);
    expect(accountsAnswered(getOf(after([{ path: 'portfolio.accounts.0.balance', value: 100 }])))).toBe(true);
  });
});

describe('emptyAccountsWrites', () => {
  it('empties every account the example holds and marks them answered', () => {
    const start = getDefaultFinancialProfile();
    const emptied = after(emptyAccountsWrites(getOf(start)), start);
    const get = getOf(emptied);
    expect(emptied.workplace).toMatchObject({ has401k: false, matchPercent: 0, matchLimit: 0, contributionPercent: 0 });
    expect(emptied.hsa).toMatchObject({ eligible: false, monthlyContribution: 0, employerAnnualContribution: 0 });
    expect(emptied.ira).toMatchObject({ traditional: false, roth: false, traditionalMonthly: 0, rothMonthly: 0 });
    expect(emptied.investing.taxableMonthlyContribution).toBe(0);
    expect(emptied.cash.emergencyFundBalance).toBe(0);
    expect(emptied.debts).toEqual([]);
    expect(emptied.portfolio.accounts).toEqual([]);
    expect(emptied.portfolio.holdings).toEqual([]);
    expect(investedBalance(get)).toBe(0);
    // Monthly saving stays Auto, and Auto is now $0.
    expect(emptied.investing.monthlyContribution).toBeNull();
    expect(monthlyInvesting(get)).toBe(0);
    expect(accountRows(get)).toEqual([]);
    expect(accountsAnswered(get)).toBe(true);
  });

  it('keeps the monthly saving the visitor saw when asked: the example sum, $1,540', () => {
    const start = getDefaultFinancialProfile();
    expect(monthlyInvesting(getOf(start))).toBe(1540);
    const emptied = after(emptyAccountsWrites(getOf(start), { keepMonthlySaving: true }), start);
    expect(emptied.investing.monthlyContribution).toBe(1540);
    // A typed monthly saving is already the visitor's own.
    const typed = after([{ path: 'investing.monthlyContribution', value: 900 }]);
    expect(emptyAccountsWrites(getOf(typed), { keepMonthlySaving: true }).some((w) => w.path === 'investing.monthlyContribution')).toBe(false);
  });
});
