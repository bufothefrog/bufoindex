/**
 * Priorities writes its answers through to the shared profile. Each test
 * applies the writes as the profile store does and reads the answer back
 * through readValues, so a write and its read cannot drift apart.
 */

import { describe, expect, it } from 'vitest';
import { emptyAccountsWrites } from '@/lib/calculators/emptyStart';
import { readLocks, readValues } from '@/lib/calculators/priorities/inputs';
import {
  balanceWrites,
  debtWrites,
  emergencyWrites,
  iraWrites,
  matchWrites,
  plan401kWrites,
  payAYearWrites,
} from '@/lib/calculators/priorities/writes';
import { CREDIT_CARD_APR } from '@/lib/constants/priorities';
import { makeGet } from '@/lib/fields/paths';
import type { Get, Write } from '@/lib/fields/types';
import { applyProfileWrites, getDefaultFinancialProfile } from '@/lib/profile/defaults';
import { withDerivedValues } from '@/lib/profile/derived';
import type { FinancialProfile } from '@/lib/profile/types';

function apply(profile: FinancialProfile, writes: Write[]): FinancialProfile {
  const { profile: next, accepted } = applyProfileWrites(profile, writes);
  return { ...next, provided: [...new Set([...(profile.provided ?? []), ...accepted])] };
}
const getOf = (profile: FinancialProfile): Get => makeGet(withDerivedValues(profile));

/** A visitor past the empty start: no example accounts, $104,000 a year. */
function emptyProfile(): FinancialProfile {
  const start = getDefaultFinancialProfile();
  let profile = apply(start, emptyAccountsWrites(getOf(start)));
  profile = apply(profile, payAYearWrites(getOf(profile), 104_000));
  return profile;
}

/** Applies one builder's writes and returns the new profile. */
function step(profile: FinancialProfile, build: (get: Get) => Write[]): FinancialProfile {
  return apply(profile, build(getOf(profile)));
}

describe('Priorities write-through', () => {
  it('reads back the pay it wrote', () => {
    expect(readValues(getOf(emptyProfile())).pay).toBe(104_000);
  });

  it('401(k) dollars a month are stored as the share of pay: $520 of $104,000 a year is 6%', () => {
    const profile = step(emptyProfile(), (get) => plan401kWrites(get, 520));
    const get = getOf(profile);
    expect(get('workplace.has401k')).toBe(true);
    expect(get('workplace.contributionPercent')).toBeCloseTo(0.06, 6);
    expect(readValues(get).plan401kMonthly).toBe(520);
  });

  it('the match cap turns the 401(k) on and starts dollar for dollar when no rate is set', () => {
    const profile = step(emptyProfile(), (get) => matchWrites(get, 0.04));
    const get = getOf(profile);
    expect(get('workplace.matchLimit')).toBe(0.04);
    expect(get('workplace.matchPercent')).toBe(1);
    expect(readValues(get).matchUpTo).toBe(0.04);
  });

  it('a balance with no account adds one; a second write sets the same row', () => {
    let profile = step(emptyProfile(), (get) => balanceWrites(get, '401k', 30_000));
    expect(readValues(getOf(profile)).balance401k).toBe(30_000);
    profile = step(profile, (get) => balanceWrites(get, '401k', 45_000));
    const values = readValues(getOf(profile));
    expect(values.balance401k).toBe(45_000);
    expect(values.saved).toBe(45_000);
    expect(readLocks(getOf(profile)).balance401k).toBe(false);
  });

  it('IRA and taxable balances add their own rows and all count in invested so far', () => {
    let profile = step(emptyProfile(), (get) => balanceWrites(get, 'ira', 12_000));
    profile = step(profile, (get) => balanceWrites(get, 'taxable', 8_000));
    const values = readValues(getOf(profile));
    expect([values.balanceIra, values.balanceTaxable, values.saved]).toEqual([12_000, 8_000, 20_000]);
    expect(getOf(profile)('ira.roth')).toBe(true);
  });

  it('two 401(k) rows lock the balance on this page, and a locked write does nothing', () => {
    let profile = step(emptyProfile(), (get) => balanceWrites(get, '401k', 10_000));
    const rows = (getOf(profile)('portfolio.accounts') as unknown[]) ?? [];
    profile = apply(profile, [{ path: 'portfolio.accounts', value: [...rows, { id: 'acc-9', kind: '401k', name: 'Old job', balance: 5_000 }] }]);
    const get = getOf(profile);
    expect(readLocks(get).balance401k).toBe(true);
    expect(readValues(get).balance401k).toBe(15_000);
    expect(balanceWrites(get, '401k', 1)).toEqual([]);
  });

  it('IRA a month goes to the Roth IRA unless only a traditional IRA is said yes to', () => {
    let profile = step(emptyProfile(), (get) => iraWrites(get, 300));
    expect(readValues(getOf(profile)).iraMonthly).toBe(300);
    expect(getOf(profile)('ira.rothMonthly')).toBe(300);
    profile = apply(emptyProfile(), [{ path: 'ira.traditional', value: true }]);
    profile = step(profile, (get) => iraWrites(get, 250));
    expect(getOf(profile)('ira.traditionalMonthly')).toBe(250);
    expect(readValues(getOf(profile)).iraMonthly).toBe(250);
  });

  it('the emergency fund is the typed balance while no account holds it', () => {
    const profile = step(emptyProfile(), (get) => emergencyWrites(get, 6_000));
    expect(getOf(profile)('cash.emergencyFundBalance')).toBe(6_000);
    expect(readValues(getOf(profile)).emergencyFund).toBe(6_000);
  });

  it('a first high-interest debt is a credit card at the G.19 rate; later writes change that row', () => {
    const start = emptyProfile();
    expect(debtWrites(getOf(start), { balance: 0 })).toEqual([]);
    let profile = step(start, (get) => debtWrites(get, { balance: 5_000 }));
    let values = readValues(getOf(profile));
    expect([values.highInterestDebt, values.debtRate]).toEqual([5_000, CREDIT_CARD_APR]);
    profile = step(profile, (get) => debtWrites(get, { rate: 0.18 }));
    profile = step(profile, (get) => debtWrites(get, { balance: 3_000 }));
    values = readValues(getOf(profile));
    expect([values.highInterestDebt, values.debtRate]).toEqual([3_000, 0.18]);
    expect((getOf(profile)('debts') as unknown[]).length).toBe(1);
  });

  it('two high-interest debts lock the slider; the shown figure is their total at the balance-weighted rate', () => {
    const profile = apply(emptyProfile(), [
      {
        path: 'debts',
        value: [
          { id: 'debts-1', name: 'Card A', balance: 3_000, interestRate: 0.2, minimumPayment: 0, extraPayment: 0, taxDeductible: false },
          { id: 'debts-2', name: 'Card B', balance: 1_000, interestRate: 0.28, minimumPayment: 0, extraPayment: 0, taxDeductible: false },
          { id: 'debts-3', name: 'Car', balance: 9_000, interestRate: 0.05, minimumPayment: 0, extraPayment: 0, taxDeductible: false },
        ],
      },
    ]);
    const get = getOf(profile);
    // (3,000 x 20% + 1,000 x 28%) / 4,000 = 22%; the 5% car loan is below the line.
    expect(readValues(get).highInterestDebt).toBe(4_000);
    expect(readValues(get).debtRate).toBeCloseTo(0.22, 10);
    expect(readLocks(get).highInterestDebt).toBe(true);
    expect(debtWrites(get, { balance: 1 })).toEqual([]);
  });
});

describe('Priorities write-through, nothing to write', () => {
  it('a $0 balance with no account adds no row and says yes to no account', () => {
    const get = getOf(emptyProfile());
    expect(balanceWrites(get, 'ira', 0)).toEqual([]);
    expect(balanceWrites(get, 'taxable', 0)).toEqual([]);
  });
});
