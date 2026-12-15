/**
 * Where one take-home paycheck goes: spending against the priority allocations (the payroll guide's paycheck flow).
 * Pure.
 */

import { monthlyToPaycheck } from '@/lib/calculations/core';
import type { AllocationResult, PaycheckProfile } from '@/lib/types';

export interface PaycheckFlow {
  /** The take-home pay of one paycheck. */
  takeHome: number;
  /** Necessary expenses plus the allocated fun money, per paycheck. */
  spending: number;
  /** What is left for the priority allocations, per paycheck. */
  priority: number;
}

/**
 * Splits one paycheck into spending and priority money. Necessary expenses
 * and the allocated fun money are monthly, so they are converted to the pay
 * frequency; the priority share is the rest of the take-home pay.
 */
export function paycheckFlow(result: AllocationResult, inputs: PaycheckProfile): PaycheckFlow {
  const takeHome = inputs.income.netPaycheck;
  const spending = monthlyToPaycheck(
    inputs.preferences.necessaryExpenses + result.funMoneyAllocated,
    inputs.income.frequency
  );
  return { takeHome, spending, priority: takeHome - spending };
}
