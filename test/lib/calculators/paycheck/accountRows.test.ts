/**
 * Step 3 of the paycheck page: the rows the profile holds, their summaries,
 * what the add chips offer, and the writes that add and remove a
 * row. The example is the artboard's: the default profile with a 50% match
 * up to 6%, 4% in, an HSA and a $200 Roth IRA.
 */

import { describe, expect, it } from 'vitest';
import {
  accountRows,
  addAccountWrites,
  addableKinds,
  debtName,
  removeAccountWrites,
  type AccountKindId,
} from '@/lib/calculators/paycheck/accountRows';
import { makeGet } from '@/lib/fields/paths';
import type { Write } from '@/lib/fields/types';
import { applyProfileWrites, getDefaultFinancialProfile } from '@/lib/profile/defaults';
import { withDerivedValues } from '@/lib/profile/derived';

const EXAMPLE: Write[] = [
  { path: 'person.age', value: 30 },
  { path: 'workplace.matchPercent', value: 0.5 },
  { path: 'workplace.matchLimit', value: 0.06 },
  { path: 'workplace.contributionPercent', value: 0.04 },
  { path: 'hsa.eligible', value: true },
  { path: 'ira.roth', value: true },
  { path: 'ira.rothMonthly', value: 200 },
];

/** The profile after the writes, each marked answered as the profile store does. */
function getFor(writes: Write[] = EXAMPLE) {
  const { profile, accepted } = applyProfileWrites(getDefaultFinancialProfile(), writes);
  return makeGet(withDerivedValues({ ...profile, provided: accepted }));
}

const summaries = (writes: Write[] = EXAMPLE, added: AccountKindId[] = []) =>
  accountRows(getFor(writes), added).map((row) => [row.name, row.summary, row.removable]);

describe('accountRows', () => {
  it('the example: 401(k), HSA, Roth IRA, taxable investing and the emergency fund', () => {
    expect(summaries()).toEqual([
      ['401(k)', '4% in, 50% match to 6%', true],
      ['HSA', 'self, $0 a month', true],
      ['Roth IRA', '$200 a month', true],
      // The default profile invests $500 a month in a taxable account.
      ['Taxable investing', '$500 a month', true],
      // A typed fund can be removed (set to $0).
      ['Emergency fund', '$9,000, 3 months', true],
    ]);
  });

  it('no accounts at all: only the emergency fund', () => {
    expect(
      summaries([
        { path: 'workplace.has401k', value: false },
        { path: 'investing.taxableMonthlyContribution', value: 0 },
      ])
    ).toEqual([['Emergency fund', '$9,000, 3 months', true]]);
  });

  it('an emptied list has no rows, not even the emergency fund', () => {
    expect(
      summaries([
        { path: 'workplace.has401k', value: false },
        { path: 'investing.taxableMonthlyContribution', value: 0 },
        { path: 'cash.emergencyFundBalance', value: 0 },
      ])
    ).toEqual([]);
  });

  it('keeps a just-added taxable or emergency fund row while it is $0', () => {
    const writes: Write[] = [
      { path: 'investing.taxableMonthlyContribution', value: 0 },
      { path: 'cash.emergencyFundBalance', value: 0 },
    ];
    expect(summaries(writes).map((r) => r[0])).not.toContain('Taxable investing');
    expect(summaries(writes, ['taxable']).map((r) => r[0])).toContain('Taxable investing');
    expect(summaries(writes, ['emergency'])).toContainEqual(['Emergency fund', '$0, 3 months', true]);
  });

  it('a fund held in a cash account cannot be removed here', () => {
    const rows = summaries([
      {
        path: 'portfolio.accounts',
        value: [{ id: 'acc-cash', kind: 'cash', name: 'Savings', balance: 4000, holdsEmergencyFund: false }],
      },
    ]);
    expect(rows).toContainEqual(['Emergency fund', '$4,000, 3 months', false]);
  });

  it('a 401(k) without a match, family HSA, a traditional IRA, one month, and debts', () => {
    const rows = summaries([
      { path: 'workplace.matchPercent', value: 0 },
      { path: 'workplace.contributionPercent', value: 0.06 },
      { path: 'hsa.eligible', value: true },
      { path: 'hsa.coverage', value: 'family' },
      { path: 'hsa.monthlyContribution', value: 150 },
      { path: 'ira.traditional', value: true },
      { path: 'ira.traditionalMonthly', value: 100 },
      { path: 'cash.targetMonths', value: 1 },
      {
        path: 'debts',
        value: [
          { id: 'd1', name: 'Card', balance: 5000, interestRate: 0.2399, minimumPayment: 100, extraPayment: 0, taxDeductible: false },
          { id: 'd2', name: '', balance: 12000, interestRate: 0.05, minimumPayment: 150, extraPayment: 0, taxDeductible: true },
        ],
      },
    ]);
    expect(rows).toEqual([
      ['401(k)', '6% in, no match', true],
      ['HSA', 'family, $150 a month', true],
      ['Traditional IRA', '$100 a month', true],
      ['Taxable investing', '$500 a month', true],
      ['Emergency fund', '$9,000, 1 month', true],
      ['Card', '$5,000 at 23.99%', true],
      ['Debt 2', '$12,000 at 5%', true],
    ]);
  });

  it('names a debt by its name or its place', () => {
    expect(debtName({ name: '  ' }, 2)).toBe('Debt 3');
    expect(debtName({ name: 'Car loan' }, 0)).toBe('Car loan');
  });
});

describe('adding and removing rows', () => {
  it('offers the kinds not shown, and always a debt', () => {
    expect(addableKinds(accountRows(getFor())).map((k) => k.label)).toEqual(['Traditional IRA', 'Debt']);
    expect(addableKinds([]).map((k) => k.label)).toEqual([
      '401(k)',
      'HSA',
      'Roth IRA',
      'Traditional IRA',
      'Taxable',
      'Emergency fund',
      'Debt',
    ]);
  });

  it('turns each kind on, and off again', () => {
    const get = getFor([{ path: 'workplace.has401k', value: false }]);
    expect(addAccountWrites(get, '401k')).toEqual({ writes: [{ path: 'workplace.has401k', value: true }], key: '401k' });
    expect(addAccountWrites(get, 'hsa').writes).toEqual([{ path: 'hsa.eligible', value: true }]);
    expect(addAccountWrites(get, 'roth-ira').writes).toEqual([{ path: 'ira.roth', value: true }]);
    expect(addAccountWrites(get, 'traditional-ira').writes).toEqual([{ path: 'ira.traditional', value: true }]);
    expect(addAccountWrites(get, 'taxable')).toEqual({ writes: [], key: 'taxable' });
    expect(addAccountWrites(get, 'emergency')).toEqual({ writes: [], key: 'emergency' });

    expect(removeAccountWrites(get, { kind: '401k', debtIndex: null })).toEqual([{ path: 'workplace.has401k', value: false }]);
    expect(removeAccountWrites(get, { kind: 'hsa', debtIndex: null })).toEqual([{ path: 'hsa.eligible', value: false }]);
    expect(removeAccountWrites(get, { kind: 'roth-ira', debtIndex: null })).toEqual([{ path: 'ira.roth', value: false }]);
    expect(removeAccountWrites(get, { kind: 'traditional-ira', debtIndex: null })).toEqual([
      { path: 'ira.traditional', value: false },
    ]);
    expect(removeAccountWrites(get, { kind: 'taxable', debtIndex: null })).toEqual([
      { path: 'investing.taxableMonthlyContribution', value: 0 },
    ]);
    expect(removeAccountWrites(get, { kind: 'emergency', debtIndex: null })).toEqual([
      { path: 'cash.emergencyFundBalance', value: 0 },
    ]);
  });

  it('adds a debt with a fresh id and removes it by index', () => {
    const added = addAccountWrites(getFor(), 'debt');
    expect(added).toEqual({ writes: [{ path: 'debts.0', value: { id: 'debts-1' } }], key: 'debt-debts-1' });
    const withDebt = [...EXAMPLE, ...added.writes];
    const rows = accountRows(getFor(withDebt));
    const debt = rows.find((r) => r.kind === 'debt')!;
    expect([debt.key, debt.name, debt.summary, debt.debtIndex]).toEqual(['debt-debts-1', 'Debt 1', '$0 at 0%', 0]);
    // A second debt skips an id already taken.
    const again = addAccountWrites(getFor([...withDebt, { path: 'debts.0.id', value: 'debts-2' }]), 'debt');
    expect(again.key).toBe('debt-debts-3');
    expect(removeAccountWrites(getFor(withDebt), debt)).toEqual([{ path: 'debts', value: [] }]);
  });
});
