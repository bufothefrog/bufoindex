/**
 * paycheckFlow: where one take-home paycheck goes. Necessary expenses and the
 * allocated fun money are monthly and are converted to the pay frequency; the
 * priority share is the rest.
 */

import { describe, expect, it } from 'vitest';
import { calculateOptimalAllocation } from '@/lib/calculations/core';
import { paycheckFlow } from '@/lib/calculators/paycheck/headline';
import type { AllocationResult, PaycheckProfile } from '@/lib/types';
import {
  createIncomeData,
  createPaycheckProfile,
  createUserPreferences,
} from '@/test/factories/test-data-factory';

/** Only funMoneyAllocated is read from the result. */
function resultWithFunMoney(funMoneyAllocated: number): AllocationResult {
  return { ...calculateOptimalAllocation(createPaycheckProfile()), funMoneyAllocated };
}

function profile(frequency: PaycheckProfile['income']['frequency'], netPaycheck: number, necessaryExpenses: number) {
  return createPaycheckProfile({
    income: createIncomeData({ frequency, netPaycheck }),
    preferences: createUserPreferences({ necessaryExpenses }),
  });
}

describe('paycheckFlow', () => {
  it('converts the monthly spending to the pay frequency', () => {
    // Monthly: (3,000 + 200) per paycheck.
    expect(paycheckFlow(resultWithFunMoney(200), profile('monthly', 5000, 3000))).toEqual({
      takeHome: 5000,
      spending: 3200,
      priority: 1800,
    });
    // Semi-monthly: 3,200 / 2.
    expect(paycheckFlow(resultWithFunMoney(200), profile('semi-monthly', 2250, 3000))).toEqual({
      takeHome: 2250,
      spending: 1600,
      priority: 650,
    });
    // Weekly: 3,250 / (52 / 12) = 750.
    const weekly = paycheckFlow(resultWithFunMoney(250), profile('weekly', 1200, 3000));
    expect(weekly.spending).toBeCloseTo(750, 10);
    expect(weekly.priority).toBeCloseTo(450, 10);
  });

  it('lets the priority share go negative when spending exceeds take-home pay', () => {
    expect(paycheckFlow(resultWithFunMoney(200), profile('monthly', 2250, 3000)).priority).toBe(-950);
  });

  it('reads the fun money the engine allocated', () => {
    const inputs = createPaycheckProfile();
    const result = calculateOptimalAllocation(inputs);
    // The factory's fun-money minimum is $200 a month; bi-weekly: 3,200 / (26 / 12) = 1,476.92 per paycheck.
    expect(result.funMoneyAllocated).toBe(200);
    const flow = paycheckFlow(result, inputs);
    expect(flow.takeHome).toBe(2250);
    expect(flow.spending).toBeCloseTo(1476.92, 2);
    expect(flow.priority).toBeCloseTo(773.08, 2);
  });
});
