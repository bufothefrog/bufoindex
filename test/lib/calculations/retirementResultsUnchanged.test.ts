/**
 * The trace is added alongside the retirement result, never into it: for each
 * case, every field but `trace` equals what the engine returned before the
 * trace existed (fixtures/retirement-results-before.json, generated from the
 * engine at 4cafa9b). Both sides go through JSON so the comparison is the
 * stored precision; the serialized strings must match as well, key order included.
 */

import { describe, expect, it } from 'vitest';
import { calculateRetirementAnalysis } from '@/lib/calculations/retirement';
import before from './fixtures/retirement-results-before.json';
import { RETIREMENT_CASES } from './fixtures/retirementCases';

const BEFORE = before as Record<string, unknown>;

describe('retirement results are unchanged by the trace', () => {
  it('covers at least ten cases', () => {
    expect(Object.keys(BEFORE).length).toBeGreaterThanOrEqual(10);
    expect(Object.keys(BEFORE).sort()).toEqual(Object.keys(RETIREMENT_CASES).sort());
  });

  for (const [name, inputs] of Object.entries(RETIREMENT_CASES)) {
    it(name, () => {
      const result: Record<string, unknown> = { ...calculateRetirementAnalysis(inputs) };
      delete result.trace;
      expect(JSON.parse(JSON.stringify(result))).toEqual(BEFORE[name]);
      // Key order too: the serialized result is the same string.
      expect(JSON.stringify(result)).toBe(JSON.stringify(BEFORE[name]));
    });
  }
});
