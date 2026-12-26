/**
 * Priorities' answers as the shared profile holds them, and the profile
 * writes each slider makes. A balance that lives in the account or debt
 * lists is written only when there is one obvious row to write (none, which
 * adds one, or exactly one without holdings); with several it is locked on
 * this page and edited where the lists are. Pure: reads through a Get,
 * returns writes; the page applies them.
 */

import { HIGH_INTEREST_THRESHOLD } from '@/lib/calculations/contributionLimits';
import { addAccountRow, materializeRow, setAccountBalance } from '@/lib/calculators/portfolio/accountWrites';
import { payAYear, payAYearWrites } from '@/lib/calculators/retirement/pageText';
import { CREDIT_CARD_APR } from '@/lib/constants/priorities';
import { listRows } from '@/lib/fields/runtime';
import type { Get, Write } from '@/lib/fields/types';
import {
  accountValue,
  accountsInEffect,
  contributionParts,
  emergencyFundAccounts,
  emergencyFundBalance,
  hasHoldings,
  isEmergencyFundAccount,
  type AccountKind,
  type AccountRow,
} from '@/lib/profile/accounts';
import type { DebtRow } from '@/lib/profile/types';

export type BalanceId = '401k' | 'ira' | 'taxable';

const KINDS: Readonly<Record<BalanceId, readonly AccountKind[]>> = {
  '401k': ['401k', 'roth-401k'],
  ira: ['roth-ira', 'traditional-ira'],
  taxable: ['brokerage'],
};

const num = (value: unknown, fallback = 0): number =>
  typeof value === 'number' && Number.isFinite(value) ? value : fallback;

/** The rows in effect (and suggested) of a balance's kinds, the emergency fund left out. */
function rowsOf(get: Get, id: BalanceId): AccountRow[] {
  const { rows, suggested } = accountsInEffect(get);
  return [...rows, ...suggested].filter((row) => KINDS[id].includes(row.kind) && !isEmergencyFundAccount(row));
}

/** The one row a balance writes: 'add' with none (a $0 balance then writes nothing), its id with exactly one without holdings, else null (locked). */
export function balanceTarget(get: Get, id: BalanceId): string | 'add' | null {
  const rows = rowsOf(get, id);
  if (rows.length === 0) return 'add';
  if (rows.length === 1 && !hasHoldings(get, rows[0].id)) return rows[0].id;
  return null;
}

export function balanceOf(get: Get, id: BalanceId): number {
  return rowsOf(get, id).reduce((sum, row) => sum + accountValue(get, row), 0);
}

/** The kind a new row takes: a traditional IRA only when that is the IRA the profile says yes to. */
function newKind(get: Get, id: BalanceId): AccountKind {
  if (id === '401k') return '401k';
  if (id === 'taxable') return 'brokerage';
  return get('ira.traditional') === true && get('ira.roth') !== true ? 'traditional-ira' : 'roth-ira';
}

/** The flag that keeps a balance's account shown on the other pages. */
function flagWrites(get: Get, id: BalanceId, kind: AccountKind): Write[] {
  if (id === '401k') return get('workplace.has401k') === true ? [] : [{ path: 'workplace.has401k', value: true }];
  if (kind === 'traditional-ira') return get('ira.traditional') === true ? [] : [{ path: 'ira.traditional', value: true }];
  if (kind === 'roth-ira') return get('ira.roth') === true ? [] : [{ path: 'ira.roth', value: true }];
  return [];
}

export function balanceWrites(get: Get, id: BalanceId, balance: number): Write[] {
  const target = balanceTarget(get, id);
  if (target === null) return [];
  const value = Math.max(0, balance);
  if (target !== 'add') {
    const row = rowsOf(get, id)[0];
    return [...flagWrites(get, id, row.kind), ...setAccountBalance(get, target, value)];
  }
  if (value <= 0) return [];
  const kind = newKind(get, id);
  const { id: rowId } = addAccountRow(get, kind);
  return [...flagWrites(get, id, kind), ...materializeRow(get, { id: rowId, kind, name: '', balance: value, holdsEmergencyFund: false })];
}

/** The emergency fund writes the typed balance while no account holds it, or the one cash account without holdings. */
export function emergencyTarget(get: Get): 'typed' | string | null {
  const accounts = emergencyFundAccounts(get);
  if (accounts.length === 0) return 'typed';
  if (accounts.length === 1 && !hasHoldings(get, accounts[0].id)) return accounts[0].id;
  return null;
}

export function emergencyWrites(get: Get, balance: number): Write[] {
  const target = emergencyTarget(get);
  const value = Math.max(0, balance);
  if (target === null) return [];
  if (target === 'typed') return [{ path: 'cash.emergencyFundBalance', value }];
  return setAccountBalance(get, target, value);
}

function debts(get: Get): DebtRow[] {
  return listRows(get('debts')) as unknown as DebtRow[];
}

const isHigh = (d: DebtRow) => num(d.interestRate) >= HIGH_INTEREST_THRESHOLD;

/** Debts at or above the high-interest line: their total and balance-weighted rate (the G.19 card rate when none owe). */
export function highInterestDebt(get: Get): { balance: number; rate: number } {
  const high = debts(get).filter((d) => isHigh(d) && num(d.balance) > 0);
  const balance = high.reduce((sum, d) => sum + num(d.balance), 0);
  const single = debts(get).filter(isHigh);
  if (balance <= 0) return { balance: 0, rate: single.length === 1 ? num(single[0].interestRate) : CREDIT_CARD_APR };
  return { balance, rate: high.reduce((sum, d) => sum + num(d.balance) * num(d.interestRate), 0) / balance };
}

/** The high-interest debt row the slider writes: 'add' with none, its index with exactly one, else null (locked). */
export function debtTarget(get: Get): number | 'add' | null {
  const indexes = debts(get)
    .map((d, i) => (isHigh(d) ? i : -1))
    .filter((i) => i >= 0);
  if (indexes.length === 0) return 'add';
  return indexes.length === 1 ? indexes[0] : null;
}

function freshDebtId(rows: readonly DebtRow[]): string {
  const taken = new Set(rows.map((row) => row.id));
  let n = rows.length + 1;
  while (taken.has(`debts-${n}`)) n += 1;
  return `debts-${n}`;
}

/** A balance of $0 with no row writes nothing; a new row is a credit card at the G.19 rate. */
export function debtWrites(get: Get, patch: { balance?: number; rate?: number }): Write[] {
  const target = debtTarget(get);
  if (target === null) return [];
  const rows = debts(get);
  if (target === 'add') {
    if (!(num(patch.balance) > 0)) return [];
    const row: DebtRow = {
      id: freshDebtId(rows),
      name: 'Credit card',
      balance: Math.max(0, num(patch.balance)),
      interestRate: patch.rate ?? CREDIT_CARD_APR,
      minimumPayment: 0,
      extraPayment: 0,
      taxDeductible: false,
    };
    return [{ path: 'debts', value: [...rows, row] }];
  }
  const next = rows.map((d, i) =>
    i === target
      ? { ...d, ...(patch.balance !== undefined && { balance: Math.max(0, patch.balance) }), ...(patch.rate !== undefined && { interestRate: patch.rate }) }
      : d
  );
  return [{ path: 'debts', value: next }];
}

/** The 401(k) a month as the profile holds it: the election share of pay, capped at the yearly limit (contributionParts). */
export function plan401kMonthly(get: Get): number {
  if (get('workplace.has401k') !== true) return 0;
  const parts = contributionParts(get);
  return parts.trad401k + parts.roth401k;
}

/** Dollars a month into the 401(k), stored as the election's share of pay; the type and Roth part stay. */
export function plan401kWrites(get: Get, monthly: number): Write[] {
  const pay = payAYear(get);
  const share = pay > 0 ? Math.max(0, monthly) * 12 / pay : 0;
  return [
    ...(get('workplace.has401k') === true || monthly <= 0 ? [] : [{ path: 'workplace.has401k', value: true }]),
    { path: 'workplace.contributionPercent', value: Number(share.toFixed(6)) },
  ];
}

/** The match cap; a first match with no rate set starts dollar for dollar (the rate is in Assumptions). */
export function matchWrites(get: Get, upTo: number): Write[] {
  const on = upTo > 0;
  return [
    ...(get('workplace.has401k') === true || !on ? [] : [{ path: 'workplace.has401k', value: true }]),
    ...(on && !(num(get('workplace.matchPercent')) > 0) ? [{ path: 'workplace.matchPercent', value: 1 }] : []),
    { path: 'workplace.matchLimit', value: Math.max(0, upTo) },
  ];
}

/** Employer dollars per dollar put in, up to the cap (0.5 for a 50% match). */
export function matchRateWrites(rate: number): Write[] {
  return [{ path: 'workplace.matchPercent', value: Math.max(0, rate) }];
}

export function iraMonthly(get: Get): number {
  const parts = contributionParts(get);
  return parts.iraTraditional + parts.iraRoth;
}

/** The IRA a month goes to the traditional IRA when that is the only one said yes to, else the Roth IRA (less any traditional amount). */
export function iraWrites(get: Get, monthly: number): Write[] {
  const value = Math.max(0, monthly);
  const trad = get('ira.traditional') === true;
  const roth = get('ira.roth') === true;
  if (trad && !roth) return [{ path: 'ira.traditionalMonthly', value }];
  const tradPart = trad ? num(get('ira.traditionalMonthly')) : 0;
  return [
    ...(roth || value <= 0 ? [] : [{ path: 'ira.roth', value: true }]),
    { path: 'ira.rothMonthly', value: Math.max(0, value - tradPart) },
  ];
}

export { emergencyFundBalance, payAYear, payAYearWrites };
