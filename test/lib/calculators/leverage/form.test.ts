/**
 * The leverage form (slice c7): every field the comparison uses, in topic screens. The comparison
 * screen is the calculator's own and the only one that asks the leverage
 * ratio (calculator-only); the market assumptions are a collapsed card on
 * the page.
 */

import { describe, expect, it } from 'vitest';
import { LEVERAGE_FORM } from '@/lib/calculators/leverage/form';
import {
  resolveOptions,
  resolveText,
  screensFor,
  summarizeScreen,
  validateFields,
  visibleScreenNotes,
} from '@/lib/fields/runtime';
import type { FieldSpec } from '@/lib/fields/types';
import { fromDefaults } from '@/test/utils/formWording';

const spec = (path: string): FieldSpec => LEVERAGE_FORM.fields.find((field) => field.path === path)!;
const calculatorScreens = (get = fromDefaults()) =>
  screensFor(LEVERAGE_FORM, get, { mode: 'all', surface: 'calculator' }).map((s) => [s.id, s.fields]);
const screenOf = (id: string) => LEVERAGE_FORM.screens.find((s) => s.id === id)!;

const MARKET_PATHS = [
  'assumptions.leverage.indexMeanReturn',
  'assumptions.leverage.indexVolatility',
  'assumptions.leverage.financingRate',
  'assumptions.leverage.expenseRatio',
  'assumptions.leverage.indexExpenseRatio',
];

describe('leverage form: screens', () => {
  it('has the comparison, facts, accounts and market screens, in that order', () => {
    expect(LEVERAGE_FORM.screens.map((s) => [s.id, s.tier, s.surface ?? 'both'])).toEqual([
      ['comparison', 'details', 'calculator'],
      ['facts', 'details', 'intake'],
      ['accounts', 'details', 'both'],
      ['market', 'assumption', 'both'],
    ]);
  });

  it('shows the comparison, the accounts and the market assumptions on the calculator', () => {
    expect(calculatorScreens()).toEqual([
      ['comparison', ['leverage.monthlyContribution', 'leverage.years', 'leverage.startingBalance', 'strategy.leverageRatio']],
      ['accounts', ['portfolio.accounts']],
      ['market', MARKET_PATHS],
    ]);
    const [comparison, , market] = screensFor(LEVERAGE_FORM, fromDefaults(), { mode: 'all', surface: 'calculator' });
    expect(comparison.title).toBe('Contributions');
    expect(market.title).toBe('Assumptions');
  });

  it('asks the leverage ratio on the comparison screen only, a calculator-only screen', () => {
    const askers = LEVERAGE_FORM.screens.filter((s) => s.fields.includes('strategy.leverageRatio'));
    expect(askers.map((s) => [s.id, s.surface])).toEqual([['comparison', 'calculator']]);
  });

  it('leaves the path count and seed to the results (Model and caveats): no note on the market screen', () => {
    const market = LEVERAGE_FORM.screens[3];
    expect(visibleScreenNotes(market, fromDefaults())).toEqual([]);
  });
});

describe('leverage form: the comparison fields', () => {
  it('derives the three overrides from the profile while they are null', () => {
    const contribution = spec('leverage.monthlyContribution');
    const years = spec('leverage.years');
    const balance = spec('leverage.startingBalance');
    const get = fromDefaults();
    expect([contribution.label, years.label, balance.label]).toEqual(['Monthly contribution', 'Years', 'Starting balance']);
    expect(resolveText(contribution.nullable!.autoLabel, get)).toBe('Your monthly taxable contribution');
    expect(resolveText(contribution.nullable!.autoLabel, fromDefaults({ 'investing.taxableMonthlyContribution': 0 }))).toBe(
      'Your monthly investing contribution'
    );
    expect(resolveText(years.nullable!.autoLabel, get)).toBe('From your age to the age you plan to stop contributing');
    expect(resolveText(balance.nullable!.autoLabel, get)).toBe('What you already have invested');
    // Defaults: taxable $500, age 25 to 65, $25,000 invested (16,225 typed in the
    // 401(k) + 8,775 of brokerage holdings).
    const auto = (field: FieldSpec, g = get) => (field.nullable!.overrideDefault as (g: typeof get) => number)(g);
    expect([auto(contribution), auto(years), auto(balance)]).toEqual([500, 40, 25000]);
    // Taxable 0: monthly investing, Auto from the answers: round2(693.33... + 346.66...) = 1,040.
    const monthly = (8 / 100) * ((4000 * 26) / 12) + (4 / 100) * ((4000 * 26) / 12);
    expect(Math.round(monthly * 100) / 100).toBe(1040);
    expect(auto(contribution, fromDefaults({ 'investing.taxableMonthlyContribution': 0 }))).toBe(1040);
    // A Custom monthly investing figure wins over Auto.
    expect(
      auto(contribution, fromDefaults({ 'investing.taxableMonthlyContribution': 0, 'investing.monthlyContribution': 1500 }))
    ).toBe(1500);
  });

  it('keeps the old units and bounds, with one short help line each', () => {
    expect(spec('leverage.monthlyContribution')).toMatchObject({
      kind: 'money',
      help: "Added at each month's start, to both funds.",
      min: 0,
      max: 1_000_000,
    });
    expect(spec('leverage.years')).toMatchObject({
      kind: 'number',
      help: '1 to 60 years.',
      unit: { suffix: ' yrs' },
      min: 1,
      max: 60,
      step: 1,
    });
    expect(spec('leverage.startingBalance')).toMatchObject({
      kind: 'money',
      help: 'Invested at month 0; 0 compares contributions only.',
      min: 0,
      max: 100_000_000,
    });
  });

  it('offers 1x, 2x and 3x plus a saved ratio, with help that depends on the ratio', () => {
    const ratio = spec('strategy.leverageRatio');
    expect(resolveOptions(ratio, fromDefaults({ 'strategy.leverageRatio': 2.5 }))).toEqual([
      { value: 1, label: '1x (index exposure, leveraged-fund fees)' },
      { value: 2, label: '2x (SSO-like daily-reset fund)' },
      { value: 2.5, label: '2.5x daily-reset fund' },
      { value: 3, label: '3x (UPRO-like daily-reset fund)' },
    ]);
    expect(resolveText(ratio.help, fromDefaults({ 'strategy.leverageRatio': 1 }))).toBe(
      'At 1x, the funds differ only in expense ratio.'
    );
    expect(resolveText(ratio.help, fromDefaults())).toBeUndefined();
    expect(resolveText(ratio.help, fromDefaults({ 'strategy.leverageRatio': 3 }))).toBeUndefined();
  });

  it('summarizes each screen in one line, auto values included', () => {
    const [comparison, , , market] = LEVERAGE_FORM.screens;
    expect(summarizeScreen(LEVERAGE_FORM, comparison, fromDefaults())).toBe('$500/mo, 40 years, $25,000 start, 2x fund');
    expect(
      summarizeScreen(LEVERAGE_FORM, comparison, fromDefaults({ 'leverage.monthlyContribution': 750, 'leverage.years': 1 }))
    ).toBe('$750/mo, 1 year, $25,000 start, 2x fund');
    expect(summarizeScreen(LEVERAGE_FORM, market, fromDefaults())).toBe('10.0% return, 16.0% volatility, 4.50% financing');
  });
});

describe('leverage form: validation', () => {
  it('requires the stop age strictly above the current age on the facts screen', () => {
    const get = fromDefaults({ 'person.age': 60, 'person.retirementAge': 60 });
    expect(validateFields(LEVERAGE_FORM, get, { screen: screenOf('facts') })).toEqual({
      'person.retirementAge': 'The retirement age needs to be above your current age.',
    });
  });

  it('checks the bounds of each fact and rate', () => {
    const get = fromDefaults({
      'investing.taxableMonthlyContribution': -1,
      'strategy.leverageRatio': 5,
      'assumptions.leverage.indexVolatility': 0.9,
      'assumptions.leverage.financingRate': -0.01,
    });
    // The ratio is not on the facts screen; the comparison screen checks it.
    expect(validateFields(LEVERAGE_FORM, get, { screen: screenOf('facts') })).toEqual({
      'investing.taxableMonthlyContribution': 'Monthly taxable contribution must be at least $0.',
    });
    const comparison = LEVERAGE_FORM.screens[0];
    expect(validateFields(LEVERAGE_FORM, get, { screen: comparison })).toEqual({
      'strategy.leverageRatio': 'Leverage ratio must be between 1 and 3.',
    });
    const market = LEVERAGE_FORM.screens[3];
    expect(validateFields(LEVERAGE_FORM, get, { screen: market })).toEqual({
      'assumptions.leverage.indexVolatility': 'Index annual volatility must be between 0% and 60%.',
      'assumptions.leverage.financingRate': 'Financing rate on borrowed exposure must be between 0% and 20%.',
    });
  });
});
