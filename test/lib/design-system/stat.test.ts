/** The stat value formatter (lib/design-system/stat.ts). */

import { describe, expect, it } from 'vitest';
import { MISSING_VALUE, formatStatValue } from '@/lib/design-system/stat';

describe('formatStatValue', () => {
  it('formats through formatValue', () => {
    expect(formatStatValue(1234.4, 'currency')).toBe('$1,234');
    expect(formatStatValue(0.0725, 'percent')).toBe('7.3%');
    expect(formatStatValue(2.25, 'multiple')).toBe('2.25x');
    expect(formatStatValue(-59300, 'currency-compact-signed')).toBe('\u2212$59.3k');
  });

  it('prints an em dash for a missing or non-finite value', () => {
    expect(MISSING_VALUE).toBe('\u2014');
    expect(formatStatValue(null, 'currency')).toBe('\u2014');
    expect(formatStatValue(Number.NaN, 'percent')).toBe('\u2014');
    expect(formatStatValue(Number.POSITIVE_INFINITY, 'count')).toBe('\u2014');
  });
});
