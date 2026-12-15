/**
 * The payroll setup instructions (lib/calculators/paycheck/payrollSetup.ts),
 * for the artboard example: $2,550 take-home, $1,523.08 spending
 * ((3,000 + 300) x 12 / 26), $1,026.92 to place over four allocations.
 */

import { describe, expect, it } from 'vitest';
import { calculateOptimalAllocation } from '@/lib/calculations/core';
import {
  AUTOMATION_TIERS,
  IMPLEMENTATION_TIPS,
  payrollSetup,
  setupLineText,
  setupText,
} from '@/lib/calculators/paycheck/payrollSetup';
import { EXAMPLE } from '../../calculations/fixtures/paycheckCases';

const result = calculateOptimalAllocation(EXAMPLE);
const lines = (tier: 'basic' | 'intermediate' | 'advanced', r = result) =>
  payrollSetup(tier, r, EXAMPLE).setup.map((l) => setupLineText(l));

describe('payrollSetup', () => {
  it('lists the three levels and the tips', () => {
    expect(AUTOMATION_TIERS.map((t) => t.value)).toEqual(['basic', 'intermediate', 'advanced']);
    expect(IMPLEMENTATION_TIPS).toHaveLength(4);
  });

  it('basic: everything to checking, then one transfer per allocation', () => {
    const basic = payrollSetup('basic', result, EXAMPLE);
    expect(basic.title).toBe('Basic Setup (Manual Transfers)');
    expect(lines('basic')).toEqual([
      'Direct deposit: 100% to checking account',
      'Amount per paycheck: $2,550',
      '',
      'Then set up automatic transfers:',
      '- 401k Employer Match: $80 bi-weekly',
      '- HSA Contribution: $169 bi-weekly',
      '- Roth IRA: $196 bi-weekly',
      '- 401k (Roth + Traditional): $582 bi-weekly',
    ]);
    expect(basic.pros).toEqual(['Simple to set up', 'Works with any employer']);
  });

  it('intermediate: checking and one savings account', () => {
    expect(lines('intermediate')).toEqual([
      'Account 1 - Checking: $1,523',
      'Account 2 - Primary Investment/Savings: $1,027',
      '',
      'Then manually allocate the investment portion:',
      '- 401k Employer Match: $80',
      '- HSA Contribution: $169',
      '- Roth IRA: $196',
      '- 401k (Roth + Traditional): $582',
    ]);
  });

  it('advanced: every allocation account after checking', () => {
    expect(lines('advanced')).toEqual([
      'Account 1 - Checking: $1,523',
      'Account 2 - 401k Employer Match: $80',
      'Account 3 - HSA Contribution: $169',
      'Account 4 - Roth IRA: $196',
      'Account 5 - 401k (Roth + Traditional): $582',
      '',
      'Note: Most payroll systems support 3-4 account splits maximum',
    ]);
  });

  it('adds the leftover as an investment account when there is one', () => {
    const withLeftover = { ...result, remainingAmount: 100 };
    expect(lines('basic', withLeftover)).toContain('- Investment account: $100 bi-weekly');
    expect(lines('advanced', withLeftover)).toContain('Account 6 - Investment: $100');
  });

  it('copies as plain text with the chosen bullet', () => {
    const text = setupText(payrollSetup('intermediate', result, EXAMPLE));
    expect(text.split('\n').slice(0, 5)).toEqual([
      'Intermediate Setup (2-Account Split)',
      '',
      'Split between checking and one investment account',
      '',
      'Account 1 - Checking: $1,523',
    ]);
    expect(text).toMatch(/^[\x20-\x7e\n]*$/);
    expect(setupText(payrollSetup('intermediate', result, EXAMPLE), '*')).toContain('* Roth IRA: $196');
  });
});
