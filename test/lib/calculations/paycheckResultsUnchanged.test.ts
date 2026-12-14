/**
 * The trace is added alongside the paycheck result, never into it: for each
 * case, every field but `trace` equals what the engine returned before the
 * trace existed (fixtures/paycheck-results-before.json, generated from the
 * engine at dbdf037). Both sides go through JSON so the comparison is the
 * stored precision.
 */

import { describe, expect, it } from 'vitest';
import { calculateOptimalAllocation } from '@/lib/calculations/core';
import before from './fixtures/paycheck-results-before.json';
import { PAYCHECK_CASES } from './fixtures/paycheckCases';

const BEFORE = before as Record<string, unknown>;

describe('paycheck results are unchanged by the trace', () => {
  it('covers at least eight cases', () => {
    expect(Object.keys(BEFORE).length).toBeGreaterThanOrEqual(8);
    expect(Object.keys(BEFORE).sort()).toEqual(Object.keys(PAYCHECK_CASES).sort());
  });

  for (const [name, inputs] of Object.entries(PAYCHECK_CASES)) {
    it(name, () => {
      const result: Record<string, unknown> = { ...calculateOptimalAllocation(inputs) };
      delete result.trace;
      expect(JSON.parse(JSON.stringify(result))).toEqual(BEFORE[name]);
    });
  }
});
