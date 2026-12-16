/**
 * The paycheck page's step 3: one row per account or debt the profile
 * holds, its one-line summary, which kinds the add chips still offer, and
 * the profile writes that add or remove a row. Pure: it reads
 * the profile through a Get and returns writes; the page applies them.
 */

import { EMERGENCY_FUND_BALANCE, EMERGENCY_FUND_MONTHS, TAXABLE_MONTHLY, usesTypedEmergencyFund } from '@/lib/fields/shared';
import { listRows } from '@/lib/fields/runtime';
import type { Get, Write } from '@/lib/fields/types';
import { formatCount } from '@/lib/format';
import { emergencyFundBalance } from '@/lib/profile/accounts';
import { CONTRIBUTION_PATH } from './bindings';
import {
  DEBTS,
  HAS_401K,
  HSA_COVERAGE,
  HSA_ELIGIBLE,
  HSA_MONTHLY_CONTRIBUTION,
  IRA_ROTH,
  IRA_ROTH_MONTHLY,
  IRA_TRADITIONAL,
  IRA_TRADITIONAL_MONTHLY,
  MATCH_LIMIT,
  MATCH_PERCENT,
} from './fields';
import { dollars, mathRate, rate } from './traceLines';

/** The kinds of row step 3 can show. */
export type AccountKindId = '401k' | 'hsa' | 'roth-ira' | 'traditional-ira' | 'taxable' | 'emergency' | 'debt';

export interface AccountRow {
  /** Unique on the page: the kind, or "debt-<id>". */
  key: string;
  kind: AccountKindId;
  /** "401(k)", or a debt's name ("Debt 1" while it has none). */
  name: string;
  /** The mono line at the right: "4% in, 50% match to 6%". */
  summary: string;
  /** Every open row offers Remove, but the emergency fund only while it is a typed balance. */
  removable: boolean;
  /** A debt's index in the profile's debts list; null for the other kinds. */
  debtIndex: number | null;
}

/** The kinds in the order the rows show, with their names (debts are named per row). */
export const ACCOUNT_KIND_NAMES: Readonly<Record<AccountKindId, string>> = {
  '401k': '401(k)',
  hsa: 'HSA',
  'roth-ira': 'Roth IRA',
  'traditional-ira': 'Traditional IRA',
  taxable: 'Taxable investing',
  emergency: 'Emergency fund',
  debt: 'Debt',
};

const num = (get: Get, path: string): number => {
  const value = get(path);
  return typeof value === 'number' && Number.isFinite(value) ? value : 0;
};

const perMonth = (amount: number) => `${dollars(amount)} a month`;

/** A debt's name, or "Debt <n>" while it has none. */
export function debtName(row: Record<string, unknown>, index: number): string {
  return typeof row.name === 'string' && row.name.trim() !== '' ? row.name : `Debt ${index + 1}`;
}

function summaryOf(get: Get, kind: Exclude<AccountKindId, 'debt'>): string {
  switch (kind) {
    case '401k': {
      const match = num(get, MATCH_PERCENT.path);
      const put = `${rate(num(get, CONTRIBUTION_PATH))} in`;
      return match > 0 ? `${put}, ${rate(match)} match to ${rate(num(get, MATCH_LIMIT.path))}` : `${put}, no match`;
    }
    case 'hsa':
      return `${get(HSA_COVERAGE.path) === 'family' ? 'family' : 'self'}, ${perMonth(num(get, HSA_MONTHLY_CONTRIBUTION.path))}`;
    case 'roth-ira':
      return perMonth(num(get, IRA_ROTH_MONTHLY.path));
    case 'traditional-ira':
      return perMonth(num(get, IRA_TRADITIONAL_MONTHLY.path));
    case 'taxable':
      return perMonth(num(get, TAXABLE_MONTHLY.path));
    case 'emergency': {
      // The balance the engine runs on: the accounts that hold the fund, or the typed one while none does.
      const months = num(get, EMERGENCY_FUND_MONTHS.path);
      return `${dollars(emergencyFundBalance(get))}, ${formatCount(months)} ${months === 1 ? 'month' : 'months'}`;
    }
  }
}

/** Whether the profile holds a row of this kind (debts are counted per row). */
function holds(get: Get, kind: Exclude<AccountKindId, 'debt'>, added: readonly AccountKindId[]): boolean {
  switch (kind) {
    case '401k':
      return get(HAS_401K.path) === true;
    case 'hsa':
      return get(HSA_ELIGIBLE.path) === true;
    case 'roth-ira':
      return get(IRA_ROTH.path) === true;
    case 'traditional-ira':
      return get(IRA_TRADITIONAL.path) === true;
    case 'taxable':
      // Taxable investing and the emergency fund have no on/off answer: each shows while it has an amount, or once added on the page.
      return added.includes(kind) || num(get, TAXABLE_MONTHLY.path) > 0;
    case 'emergency':
      return added.includes(kind) || emergencyFundBalance(get) > 0;
  }
}

const SINGLE_KINDS = ['401k', 'hsa', 'roth-ira', 'traditional-ira', 'taxable', 'emergency'] as const;

/**
 * The rows of step 3, in a fixed order: 401(k), HSA, Roth IRA, Traditional
 * IRA, taxable investing, the emergency fund, then one row per debt.
 * `added` keeps a just-added taxable or emergency fund row on screen while it is $0.
 */
export function accountRows(get: Get, added: readonly AccountKindId[] = []): AccountRow[] {
  const singles = SINGLE_KINDS.filter((kind) => holds(get, kind, added)).map(
    (kind): AccountRow => ({
      key: kind,
      kind,
      name: ACCOUNT_KIND_NAMES[kind],
      summary: summaryOf(get, kind),
      removable: kind !== 'emergency' || usesTypedEmergencyFund(get),
      debtIndex: null,
    })
  );
  const debts = listRows(get(DEBTS.path)).map(
    (row, index): AccountRow => ({
      key: `debt-${typeof row.id === 'string' && row.id !== '' ? row.id : index}`,
      kind: 'debt',
      name: debtName(row, index),
      summary: `${dollars(typeof row.balance === 'number' ? row.balance : 0)} at ${mathRate(typeof row.interestRate === 'number' ? row.interestRate : 0)}`,
      removable: true,
      debtIndex: index,
    })
  );
  return [...singles, ...debts];
}

/** The add chips' words, where they differ from the row names. */
const ADD_LABELS: Readonly<Partial<Record<AccountKindId, string>>> = { taxable: 'Taxable' };

/** The kinds the add chips offer: those not shown yet, and always another debt. */
export function addableKinds(rows: readonly AccountRow[]): { kind: AccountKindId; label: string }[] {
  const shown = new Set(rows.map((row) => row.kind));
  return (['401k', 'hsa', 'roth-ira', 'traditional-ira', 'taxable', 'emergency', 'debt'] as const)
    .filter((kind) => kind === 'debt' || !shown.has(kind))
    .map((kind) => ({ kind, label: ADD_LABELS[kind] ?? ACCOUNT_KIND_NAMES[kind] }));
}

/** A debt id no current row has: "debts-<n>", as the field list makes them. */
function freshDebtId(rows: readonly Record<string, unknown>[]): string {
  const taken = new Set(rows.map((row) => row.id));
  let n = rows.length + 1;
  while (taken.has(`debts-${n}`)) n += 1;
  return `debts-${n}`;
}

export interface AddResult {
  writes: Write[];
  /** The key of the row the add makes, so the page can open it. */
  key: string;
}

/** The writes that add a row of this kind (taxable investing and the emergency fund need none: the page keeps them shown). */
export function addAccountWrites(get: Get, kind: AccountKindId): AddResult {
  switch (kind) {
    case '401k':
      return { writes: [{ path: HAS_401K.path, value: true }], key: kind };
    case 'hsa':
      return { writes: [{ path: HSA_ELIGIBLE.path, value: true }], key: kind };
    case 'roth-ira':
      return { writes: [{ path: IRA_ROTH.path, value: true }], key: kind };
    case 'traditional-ira':
      return { writes: [{ path: IRA_TRADITIONAL.path, value: true }], key: kind };
    case 'taxable':
    case 'emergency':
      return { writes: [], key: kind };
    case 'debt': {
      const rows = listRows(get(DEBTS.path));
      const id = freshDebtId(rows);
      return { writes: [{ path: `${DEBTS.path}.${rows.length}`, value: { id } }], key: `debt-${id}` };
    }
  }
}

/** The writes that remove a row: the kind's answer turned off, taxable or a typed emergency fund set to $0, or the debt dropped from the list. */
export function removeAccountWrites(get: Get, row: Pick<AccountRow, 'kind' | 'debtIndex'>): Write[] {
  switch (row.kind) {
    case '401k':
      return [{ path: HAS_401K.path, value: false }];
    case 'hsa':
      return [{ path: HSA_ELIGIBLE.path, value: false }];
    case 'roth-ira':
      return [{ path: IRA_ROTH.path, value: false }];
    case 'traditional-ira':
      return [{ path: IRA_TRADITIONAL.path, value: false }];
    case 'taxable':
      return [{ path: TAXABLE_MONTHLY.path, value: 0 }];
    case 'emergency':
      return usesTypedEmergencyFund(get) ? [{ path: EMERGENCY_FUND_BALANCE.path, value: 0 }] : [];
    case 'debt':
      return [{ path: DEBTS.path, value: listRows(get(DEBTS.path)).filter((_, i) => i !== row.debtIndex) }];
  }
}
