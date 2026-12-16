/**
 * Set it up at work: two ways to route one paycheck's plan to its accounts,
 * automatic transfers from checking or a split direct deposit. Built from
 * the result's own lines (resultLines); the 401(k) and HSA lines are left
 * out, because the employer's payroll already takes them. Pure.
 */

import type { AllocationResult } from '@/lib/types';
import { dollars, mathRate, resultLines } from './traceLines';

export type SetupWay = 'transfers' | 'split';

/** The two ways in display order. */
export const SETUP_WAYS: readonly { value: SetupWay; label: string }[] = [
  { value: 'transfers', label: 'Automatic transfers' },
  { value: 'split', label: 'Split direct deposit' },
];

/** One account's line: "Roth IRA" and "$288 a paycheck". */
export interface SetupLine {
  account: string;
  amount: string;
}

/** The steps payroll handles: the match and the other 401(k) lines, and the HSA. */
const PAYROLL_STEPS: ReadonlySet<string> = new Set(['employer-match', 'additional-401k', 'mega-backdoor', 'hsa-max']);

/** Each account outside payroll with its amount a paycheck, after this plan. */
function accountAmounts(result: AllocationResult): { account: string; amount: number }[] {
  return result.trace.steps.flatMap((step) => {
    if (step.allocationIndex === null || !step.figures || PAYROLL_STEPS.has(step.id)) return [];
    const line = resultLines(result).find((l) => l.stepId === step.id);
    if (!line) return [];
    const { amount } = result.allocations[step.allocationIndex];
    // A Roth IRA already funded moves its whole amount after the plan, not only the added part.
    const total = step.figures.kind === 'roth-ira' ? step.figures.afterPerPaycheck : amount;
    return [{ account: line.title, amount: total }];
  });
}

/**
 * The lines of one way. Transfers: each account's amount a paycheck from
 * checking. Split: each account's amount and its share of the take-home,
 * then checking for the rest.
 */
export function setupLines(way: SetupWay, result: AllocationResult): SetupLine[] {
  const accounts = accountAmounts(result);
  if (way === 'transfers') {
    return accounts.map(({ account, amount }) => ({ account, amount: `${dollars(amount)} a paycheck` }));
  }
  const net = result.trace.pay.net;
  return [
    ...accounts.map(({ account, amount }) => ({
      account,
      amount: net > 0 ? `${dollars(amount)} or ${mathRate(amount / net)}` : dollars(amount),
    })),
    { account: 'Checking', amount: 'the rest' },
  ];
}
