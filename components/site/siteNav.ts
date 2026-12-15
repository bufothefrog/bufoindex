import type { CalculatorId } from '@/lib/calculators/types';

/** The calculators as the header menu and the 404 page name them, in site order. */
export const SITE_NAV: ReadonlyArray<{ id: CalculatorId; label: string }> = [
  { id: 'paycheck', label: 'Paycheck' },
  { id: 'portfolio', label: 'Rebalance' },
  { id: 'leverage', label: 'Leverage' },
  { id: 'retirement', label: 'Retirement' },
];
