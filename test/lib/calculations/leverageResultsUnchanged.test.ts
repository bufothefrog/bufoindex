/**
 * The trace is added alongside the leverage result, never into it: for each
 * case, every field but `trace` equals what the engine returned before the
 * trace existed (fixtures/leverage-results-before.json, generated from the
 * engine at a6b0347). Both sides go through JSON so the comparison is the
 * stored precision; the serialized strings must match as well, key order
 * included. A medianPath longer than 61 points is pinned by its length, the
 * SHA-256 of its JSON and the points at months 0, 120, 240 and the last (those it has);
 * shorter ones are pinned whole.
 */

import { createHash } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { simulateDcaComparison, type MedianPathPoint } from '@/lib/calculations/leverageComparison';
import before from './fixtures/leverage-results-before.json';
import { LEVERAGE_CASES } from './fixtures/leverageCases';

const BEFORE = before as Record<string, Record<string, unknown>>;

interface PinnedPath {
  length: number;
  sha256: string;
  sample: MedianPathPoint[];
}

/** The sampled months: 0, 120, 240 and the last, those the path has, each once. */
function sampleMonths(length: number): number[] {
  return [0, 120, 240, length - 1].filter((month, k, all) => month < length && all.indexOf(month) === k);
}

function isPinnedPath(value: unknown): value is PinnedPath {
  return typeof value === 'object' && value !== null && 'sha256' in value;
}

describe('leverage results are unchanged by the trace', () => {
  it('covers at least ten cases', () => {
    expect(Object.keys(BEFORE).length).toBeGreaterThanOrEqual(10);
    expect(Object.keys(BEFORE).sort()).toEqual(Object.keys(LEVERAGE_CASES).sort());
  });

  for (const [name, inputs] of Object.entries(LEVERAGE_CASES)) {
    it(name, () => {
      const result: Record<string, unknown> = { ...simulateDcaComparison(inputs) };
      delete result.trace;
      const pinned = BEFORE[name];
      const path = result.medianPath as MedianPathPoint[];
      if (isPinnedPath(pinned.medianPath)) {
        const { length, sha256, sample } = pinned.medianPath;
        expect(path.length).toBe(length);
        expect(createHash('sha256').update(JSON.stringify(path)).digest('hex')).toBe(sha256);
        expect(sampleMonths(length).map((i) => path[i])).toEqual(sample);
        result.medianPath = pinned.medianPath;
      }
      expect(JSON.parse(JSON.stringify(result))).toEqual(pinned);
      // Key order too: the serialized result is the same string.
      expect(JSON.stringify(result)).toBe(JSON.stringify(pinned));
    });
  }
});
