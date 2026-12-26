import type { CalculatorId } from '@/lib/calculators/types';

/** The calculators as the header menu and the 404 page name them, in site order. */
export const SITE_NAV: ReadonlyArray<{ id: CalculatorId; label: string }> = [
  { id: 'paycheck', label: 'Paycheck' },
  { id: 'portfolio', label: 'Rebalance' },
  { id: 'leverage', label: 'Leverage' },
  { id: 'retirement', label: 'Retirement' },
];

/** Priorities, the front door: first in the menu, ahead of the calculators; not in the registry yet. */
export const FRONT_DOOR = { label: 'Priorities', href: '/tools/priorities' } as const;
