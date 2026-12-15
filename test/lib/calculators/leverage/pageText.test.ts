/**
 * The leverage page's own words (lib/calculators/leverage/pageText.ts): the
 * title before a run, the ratio chips, the Auto labels, the assumption
 * groups and their defaults, the year ticks and the line for a failing rule.
 */

import { describe, expect, it } from 'vitest';
import {
  MARKET_GROUPS,
  MARKET_PATHS,
  autoMoneyLabel,
  autoYearsLabel,
  dollarsChipLabel,
  fixLine,
  fundTitleText,
  inputError,
  isAuto,
  marketDefaultWrites,
  ratioChipLabels,
  titleText,
  yearTick,
} from '@/lib/calculators/leverage/pageText';
import { makeGet } from '@/lib/fields/paths';

const getOf = (values: Record<string, unknown>) => makeGet(values);

describe('leverage page text', () => {
  it('titles the page and step 2 from the ratio the profile holds', () => {
    expect(titleText(getOf({ strategy: { leverageRatio: 3 } }))).toBe('Is a 3x fund worth it?');
    expect(titleText(getOf({ strategy: { leverageRatio: 1 } }))).toBe("What does a 1x fund's fee cost?");
    expect(titleText(getOf({}))).toBe('Is a 2x fund worth it?');
    expect(fundTitleText(getOf({ strategy: { leverageRatio: 2.5 } }))).toBe('The 2.5x fund');
  });

  it('labels the ratio chips, a saved ratio off the list included', () => {
    expect(ratioChipLabels(getOf({ strategy: { leverageRatio: 2 } }))).toEqual({ 1: '1x', 2: '2x', 3: '3x' });
    expect(ratioChipLabels(getOf({ strategy: { leverageRatio: 2.5 } }))).toEqual({ 1: '1x', 2: '2x', 2.5: '2.5x', 3: '3x' });
  });

  it('writes the Auto labels and tells Auto from a typed value', () => {
    expect(autoMoneyLabel(500)).toBe('Auto $500');
    expect(autoYearsLabel(40)).toBe('Auto 40 years');
    expect(autoYearsLabel(1)).toBe('Auto 1 year');
    expect(isAuto(getOf({ leverage: { years: null } }), 'leverage.years')).toBe(true);
    expect(isAuto(getOf({ leverage: { years: 20 } }), 'leverage.years')).toBe(false);
    expect(dollarsChipLabel('nominal')).toBe('Future dollars');
  });

  it('splits the five rates into groups of at most three, and restores the defaults', () => {
    expect(MARKET_GROUPS.map((g) => g.rows.map((r) => r.label))).toEqual([
      ['Index return', 'Volatility', 'Borrowing'],
      ['Fund fee', 'Index fee'],
    ]);
    expect(MARKET_GROUPS.flatMap((g) => g.rows.map((r) => r.spec.path)).sort()).toEqual([...MARKET_PATHS].sort());
    expect(marketDefaultWrites()).toEqual([
      { path: 'assumptions.leverage.indexMeanReturn', value: 0.1 },
      { path: 'assumptions.leverage.indexVolatility', value: 0.16 },
      { path: 'assumptions.leverage.financingRate', value: 0.045 },
      { path: 'assumptions.leverage.expenseRatio', value: 0.0089 },
      { path: 'assumptions.leverage.indexExpenseRatio', value: 0.0003 },
    ]);
  });

  it('ticks the years', () => {
    expect([0, 10, 40].map(yearTick)).toEqual(['now', '10 yr', '40 yr']);
  });

  it('says what to fix', () => {
    const nothing = { calculation: 'Enter a monthly contribution or a starting balance.' };
    expect(fixLine(nothing)).toBe('Set each month or starting with above $0 to see the markets.');
    expect(inputError(nothing)).toBe('Enter a monthly contribution or a starting balance.');
    expect(fixLine({ 'leverage.years': 'Years must be at most 60.' })).toBe('Years must be at most 60.');
    expect(inputError({ 'leverage.years': 'Years must be at most 60.' })).toBe('Years must be at most 60.');
    expect(inputError({ calculation: 'The run failed.' })).toBeUndefined();
    expect(fixLine({})).toBe('');
  });
});
