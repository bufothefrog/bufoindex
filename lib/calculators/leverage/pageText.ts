/**
 * The leverage page's own words and values that come from the profile
 * rather than the engine: the title before a run, the ratio chips, the Auto
 * labels, the assumption groups and their defaults, the chart's year ticks
 * and the line that stands in for the results while an input rule fails.
 * Pure, plain ASCII.
 */

import { makeGet } from '@/lib/fields/paths';
import { isFiniteNumber, resolveOptions } from '@/lib/fields/runtime';
import type { FieldErrors, FieldSpec, Get, Write } from '@/lib/fields/types';
import { formatCurrency, formatMultiple } from '@/lib/format';
import { getDefaultFinancialProfile } from '@/lib/profile/defaults';
import { LEVERAGE_RATIO_PATH, MONTHLY_CONTRIBUTION_PATH, STARTING_BALANCE_PATH, YEARS_PATH } from './bindings';
import { LEVERAGE_RATIO, MARKET_FIELDS } from './fields';
import { pageTitle } from './traceLines';

export { dollarsChipLabel } from '@/lib/calculators/retirement/pageText';

/** The ratio a page with no run yet shows: the profile's, 2 when it holds none. */
function ratioOf(get: Get): number {
  const ratio = get(LEVERAGE_RATIO_PATH);
  return isFiniteNumber(ratio) ? ratio : 2;
}

/** "Is a 2x fund worth it?", from the ratio the profile holds (the formatter's title once a run lands). */
export function titleText(get: Get): string {
  return pageTitle(ratioOf(get));
}

/** The step 2 title before a run: "The 2x fund". */
export function fundTitleText(get: Get): string {
  return `The ${formatMultiple(ratioOf(get))} fund`;
}

/** Each ratio chip's text by option value: "1x", "2x", "3x", and a saved ratio off the list ("2.5x"). */
export function ratioChipLabels(get: Get): Record<string, string> {
  return Object.fromEntries(resolveOptions(LEVERAGE_RATIO, get).map((option) => [String(option.value), formatMultiple(Number(option.value))]));
}

/** "Auto $500": the button that drops a typed amount for the one the profile implies. */
export function autoMoneyLabel(amount: number): string {
  return `Auto ${formatCurrency(amount)}`;
}

/** "Auto 40 years": the same for the horizon. */
export function autoYearsLabel(years: number): string {
  return `Auto ${years} ${years === 1 ? 'year' : 'years'}`;
}

/** The three overrides of step 1, by profile path; null means Auto. */
export const OVERRIDE_PATHS = {
  monthly: MONTHLY_CONTRIBUTION_PATH,
  years: YEARS_PATH,
  starting: STARTING_BALANCE_PATH,
} as const;

/** True while the override at `path` is on Auto (the profile holds no number there). */
export function isAuto(get: Get, path: string): boolean {
  return !isFiniteNumber(get(path));
}

export interface MarketGroup {
  id: 'market' | 'fees';
  /** The chip that shows the group. */
  label: string;
  rows: readonly { spec: FieldSpec; label: string }[];
}

const byPath = (path: string): FieldSpec => {
  const spec = MARKET_FIELDS.find((field) => field.path === path);
  if (!spec) throw new Error(`no market field at ${path}`);
  return spec;
};

/** The five rates in two groups, so the panel never shows more than three sliders. */
export const MARKET_GROUPS: readonly MarketGroup[] = [
  {
    id: 'market',
    label: 'Market',
    rows: [
      { spec: byPath('assumptions.leverage.indexMeanReturn'), label: 'Index return' },
      { spec: byPath('assumptions.leverage.indexVolatility'), label: 'Volatility' },
      { spec: byPath('assumptions.leverage.financingRate'), label: 'Borrowing' },
    ],
  },
  {
    id: 'fees',
    label: 'Fees',
    rows: [
      { spec: byPath('assumptions.leverage.expenseRatio'), label: 'Fund fee' },
      { spec: byPath('assumptions.leverage.indexExpenseRatio'), label: 'Index fee' },
    ],
  },
];

/** The paths Restore defaults puts back. */
export const MARKET_PATHS: readonly string[] = MARKET_FIELDS.map((spec) => spec.path);

/** Restore defaults: each rate back to the default profile's value. */
export function marketDefaultWrites(): Write[] {
  const defaults = makeGet(getDefaultFinancialProfile());
  return MARKET_PATHS.map((path) => ({ path, value: defaults(path) }));
}

/** The chart's x ticks: "now", then "10 yr". */
export function yearTick(years: number): string {
  return years === 0 ? 'now' : `${years} yr`;
}

/** The engine's own rule, under 'calculation': something has to be invested. */
const NOTHING_IN = 'Enter a monthly contribution or a starting balance.';

/** The line that stands in for steps 3 to 7 while an input rule fails. */
export function fixLine(errors: FieldErrors): string {
  if (errors.calculation === NOTHING_IN) return 'Set each month or starting with above $0 to see the markets.';
  return Object.values(errors)[0] ?? '';
}

/** The message step 1 shows on its header, for its own fields and the engine's rule. */
export function inputError(errors: FieldErrors): string | undefined {
  for (const path of Object.values(OVERRIDE_PATHS)) {
    if (errors[path]) return errors[path];
  }
  return errors.calculation === NOTHING_IN ? NOTHING_IN : undefined;
}
