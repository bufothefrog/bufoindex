/**
 * The paycheck page's own words that come from the profile rather than the
 * engine: the title and the setting chips' labels. Pure, plain ASCII.
 */

import { PAY_FREQUENCY_META, type PayFrequency } from '@/lib/constants/frequency';
import { AGE, FILING_STATUS, NET_PAY, PAY_FREQUENCY, STATE } from '@/lib/fields/shared';
import { resolveOptions } from '@/lib/fields/runtime';
import type { Get } from '@/lib/fields/types';
import { dollars } from './traceLines';

function sentenceCase(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1);
}

/** "Where should my $2,550 go?", or "Where should my paycheck go?" without a take-home. */
export function titleText(get: Get): string {
  const net = get(NET_PAY.path);
  return typeof net === 'number' && net > 0 ? `Where should my ${dollars(net)} go?` : 'Where should my paycheck go?';
}

/** "Every 2 weeks". */
export function frequencyChipLabel(get: Get): string {
  const meta = PAY_FREQUENCY_META[get(PAY_FREQUENCY.path) as PayFrequency] ?? PAY_FREQUENCY_META['bi-weekly'];
  return sentenceCase(meta.cadence);
}

/** "Single, CA": the filing status as the field's option says it, then the state. */
export function taxChipLabel(get: Get): string {
  const status = resolveOptions(FILING_STATUS, get).find((option) => option.value === get(FILING_STATUS.path));
  const state = String(get(STATE.path) ?? '');
  return [status?.label, state].filter((part) => part && part !== '').join(', ');
}

/** "Age 30". */
export function ageChipLabel(get: Get): string {
  return `Age ${String(get(AGE.path) ?? '')}`.trim();
}

/** The risk-tolerance chips on this page: the name only, without the spec label's ordering note. */
export const RISK_TOLERANCE_CHIPS = {
  conservative: 'Conservative',
  moderate: 'Moderate',
  optimizer: 'Optimizer',
} as const;
