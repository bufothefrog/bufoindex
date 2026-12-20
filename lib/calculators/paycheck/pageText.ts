/**
 * The paycheck page's own words that come from the profile rather than the
 * engine: the title and the chip labels. Pure, plain ASCII.
 */

import { NET_PAY } from '@/lib/fields/shared';
import type { Get } from '@/lib/fields/types';
import { dollars } from './traceLines';

/** "Where should my $2,550 go?", or "Where should my paycheck go?" without a take-home. */
export function titleText(get: Get): string {
  const net = get(NET_PAY.path);
  return typeof net === 'number' && net > 0 ? `Where should my ${dollars(net)} go?` : 'Where should my paycheck go?';
}

/** The pay frequency chips of step 1, in the spec's order. */
export const PAY_FREQUENCY_CHIPS = {
  weekly: 'Weekly',
  'bi-weekly': 'Every 2 weeks',
  'semi-monthly': 'Twice a month',
  monthly: 'Monthly',
} as const;

/** The risk-tolerance chips on this page: the name only, without the spec label's ordering note. */
export const RISK_TOLERANCE_CHIPS = {
  conservative: 'Conservative',
  moderate: 'Moderate',
  optimizer: 'Optimizer',
} as const;
