/**
 * The payroll setup guide's instructions: how to route one paycheck's plan
 * through direct deposit at three automation levels. Built from the result's
 * own allocations and leftover and the paycheck flow (./headline); nothing is
 * recomputed here. Pure; the old PayrollSetupGuide and the new page both read
 * it.
 */

import { PAY_FREQUENCY_META } from '@/lib/constants/frequency';
import { formatCurrency } from '@/lib/format';
import type { AllocationResult, PaycheckProfile } from '@/lib/types';
import { paycheckFlow } from './headline';

export type AutomationTier = 'basic' | 'intermediate' | 'advanced';

/** The three levels in display order, with their short descriptions. */
export const AUTOMATION_TIERS: readonly { value: AutomationTier; label: string; description: string }[] = [
  { value: 'basic', label: 'Basic', description: 'Manual transfers' },
  { value: 'intermediate', label: 'Intermediate', description: '2-account split' },
  { value: 'advanced', label: 'Advanced', description: 'Multi-account split' },
];

/** General notes shown under every level. */
export const IMPLEMENTATION_TIPS: readonly string[] = [
  'Contact your HR/Payroll department with the account routing information',
  'Changes typically take 1-2 pay periods to take effect',
  'Keep backup transfers set up during the transition period',
  'Review and adjust quarterly based on income or expense changes',
];

/** One setup line: plain, an indented list item, or a blank spacer. */
export type SetupLine = { kind: 'line'; text: string } | { kind: 'item'; text: string } | { kind: 'gap' };

export interface SetupInstructions {
  tier: AutomationTier;
  title: string;
  description: string;
  setup: SetupLine[];
  pros: string[];
  cons: string[];
}

const line = (text: string): SetupLine => ({ kind: 'line', text });
const item = (text: string): SetupLine => ({ kind: 'item', text });
const GAP: SetupLine = { kind: 'gap' };

/** The instructions for one level, from the result and the profile it was run on. */
export function payrollSetup(tier: AutomationTier, result: AllocationResult, profile: PaycheckProfile): SetupInstructions {
  const flow = paycheckFlow(result, profile);
  // AllocationItem.amount and remainingAmount are already per paycheck.
  const { allocations, remainingAmount: remaining } = result;
  const phrase = PAY_FREQUENCY_META[profile.income.frequency].phrase;
  switch (tier) {
    case 'basic':
      return {
        tier,
        title: 'Basic Setup (Manual Transfers)',
        description: 'Everything goes to checking account, you handle transfers manually',
        setup: [
          line('Direct deposit: 100% to checking account'),
          line(`Amount per paycheck: ${formatCurrency(flow.takeHome)}`),
          GAP,
          line('Then set up automatic transfers:'),
          ...allocations.map((allocation) => item(`${allocation.account}: ${formatCurrency(allocation.amount)} ${phrase}`)),
          ...(remaining > 0 ? [item(`Investment account: ${formatCurrency(remaining)} ${phrase}`)] : []),
        ],
        pros: ['Simple to set up', 'Works with any employer'],
        cons: ['Requires manual management', 'Delays in transfers'],
      };
    case 'intermediate':
      return {
        tier,
        title: 'Intermediate Setup (2-Account Split)',
        description: 'Split between checking and one investment account',
        setup: [
          line(`Account 1 - Checking: ${formatCurrency(flow.spending)}`),
          line(`Account 2 - Primary Investment/Savings: ${formatCurrency(flow.priority)}`),
          GAP,
          line('Then manually allocate the investment portion:'),
          ...allocations.map((allocation) => item(`${allocation.account}: ${formatCurrency(allocation.amount)}`)),
        ],
        pros: ['Automates savings', 'Keeps spending money separate'],
        cons: ['Still requires some manual allocation'],
      };
    case 'advanced':
      return {
        tier,
        title: 'Advanced Setup (Multi-Account Split)',
        description: 'Direct deposit splits to multiple accounts automatically',
        setup: [
          line(`Account 1 - Checking: ${formatCurrency(flow.spending)}`),
          ...allocations
            .slice(0, 3)
            .map((allocation, index) => line(`Account ${index + 2} - ${allocation.account}: ${formatCurrency(allocation.amount)}`)),
          ...(remaining > 0 ? [line(`Account ${allocations.length + 2} - Investment: ${formatCurrency(remaining)}`)] : []),
          GAP,
          line('Note: Most payroll systems support 3-4 account splits maximum'),
        ],
        pros: ['Fully automated', 'No manual transfers needed'],
        cons: ['Requires employer support', 'Limited account splits'],
      };
  }
}

/** One setup line as text: an item starts with `bullet` and a space, a gap is ''. */
export function setupLineText(setupLine: SetupLine, bullet = '-'): string {
  switch (setupLine.kind) {
    case 'gap':
      return '';
    case 'item':
      return `${bullet} ${setupLine.text}`;
    default:
      return setupLine.text;
  }
}

/** The instructions as plain text, for Copy: title, description, then the setup lines. */
export function setupText(instructions: SetupInstructions, bullet = '-'): string {
  const lines = instructions.setup.map((l) => setupLineText(l, bullet));
  return `${instructions.title}\n\n${instructions.description}\n\n${lines.join('\n')}`;
}
