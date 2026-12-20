/**
 * Set it up at work (lib/calculators/paycheck/payrollSetup.ts): the two ways
 * and their lines, from the result's own figures. The artboard example
 * places $1,026.92 of a $2,550 take-home: the 401(k) match $80, the HSA
 * $169, the Roth IRA $92 -> $288 and the 401(k) $582.
 */

import { describe, expect, it } from 'vitest';
import { calculateOptimalAllocation } from '@/lib/calculations/core';
import { SETUP_WAYS, setupLines } from '@/lib/calculators/paycheck/payrollSetup';
import { EXAMPLE } from '../../calculations/fixtures/paycheckCases';

const result = calculateOptimalAllocation(EXAMPLE);
const text = (way: 'transfers' | 'split', r = result) => setupLines(way, r).map((l) => `${l.account}: ${l.amount}`);

describe('setupLines', () => {
  it('offers two ways, transfers first', () => {
    expect(SETUP_WAYS.map((w) => w.label)).toEqual(['Automatic transfers', 'Split direct deposit']);
  });

  it('transfers: one line per account outside payroll, its whole amount a paycheck', () => {
    // The 401(k) and HSA go through payroll; the Roth IRA moves its $92 and the plan's $196.
    expect(text('transfers')).toEqual(['Roth IRA: $288 a paycheck']);
  });

  it('split: each account with its share of the $2,550 take-home, then checking for the rest', () => {
    // The Roth IRA's limit a paycheck, $7,500 / 26 = $288.46, over $2,550 = 11.31%.
    expect(text('split')).toEqual(['Roth IRA: $288 or 11.31%', 'Checking: the rest']);
  });

  it('a debt and the emergency fund each get a line, in the plan order', () => {
    const r = calculateOptimalAllocation({
      ...EXAMPLE,
      benefits: { ...EXAMPLE.benefits, hsa: { ...EXAMPLE.benefits.hsa, eligible: false } },
      preferences: { ...EXAMPLE.preferences, currentEmergencyFund: 8800 },
      debts: [{ id: 'd1', name: 'Card', balance: 300, interestRate: 0.24, minimumPayment: 50, extraPayment: 0, taxDeductible: false }],
    });
    // The card's $300 less its $23.08 minimum a paycheck, then the fund's last $200 to its $9,000.
    expect(text('transfers', r)).toEqual(['Card: $277 a paycheck', 'Emergency fund: $200 a paycheck', 'Roth IRA: $288 a paycheck']);
  });

  it('nothing outside payroll: split is checking alone', () => {
    const r = calculateOptimalAllocation({ ...EXAMPLE, income: { ...EXAMPLE.income, netPaycheck: 0 } });
    expect(text('transfers', r)).toEqual([]);
    expect(text('split', r)).toEqual(['Checking: the rest']);
  });
});
