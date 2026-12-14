/**
 * The paycheck allocator's order of operations and the one rule for each
 * step's status: not applicable, complete, urgent, or open. The engine
 * records the outcome in its trace (core.ts) and the results' step cards
 * (lib/utils/stepStatusUtils.ts calculateStepStatus) read the same function,
 * so the two cannot drift. A status depends on the profile only, never on the
 * allocations. Pure.
 */

import type { PaycheckProfile } from '../types';
import { HIGH_INTEREST_THRESHOLD, limit401k, limitHsa, limitIra } from './contributionLimits';

/** The steps in the order the engine runs them (core.ts, lib/constants/financialSteps.ts). */
export const PAYCHECK_STEP_IDS = [
  'employer-match',
  'high-interest-debt',
  'emergency-full',
  'hsa-max',
  'roth-ira',
  'additional-401k',
  'mega-backdoor',
  'taxable-investment',
] as const;

export type PaycheckStepId = (typeof PAYCHECK_STEP_IDS)[number];

/**
 * not-applicable: the step does not apply to this profile (no plan, no
 * qualifying debt, not eligible). complete: the profile already meets the
 * step's target. urgent: below target where the gap has a cost today (a
 * missed match, high-interest debt). open: anything else.
 */
export type StepState = 'not-applicable' | 'complete' | 'urgent' | 'open';

export interface StepCondition {
  isNotApplicable: boolean;
  isComplete: boolean;
  isUrgent: boolean;
  /** The three flags as one value; at most one flag is ever true. */
  state: StepState;
}

function notApplicable(stepId: string, profile: PaycheckProfile): boolean {
  switch (stepId) {
    case 'hsa-max':
      return !profile.benefits.hsa.eligible;
    case 'employer-match':
      return !profile.benefits.employer401k.available;
    case 'high-interest-debt':
      return !profile.debts.some(d => d.interestRate > HIGH_INTEREST_THRESHOLD);
    case 'mega-backdoor':
      return !profile.benefits.employer401k.afterTaxAvailable;
    default:
      return false;
  }
}

function complete(stepId: string, profile: PaycheckProfile): boolean {
  switch (stepId) {
    case 'employer-match':
      return profile.benefits.employer401k.available &&
             profile.benefits.employer401k.currentContribution >= profile.benefits.employer401k.matchLimit;
    case 'high-interest-debt':
      return profile.debts.length === 0 ||
             !profile.debts.some(d => d.interestRate > HIGH_INTEREST_THRESHOLD && d.balance > 0);
    // A target of $0 means necessary expenses have not been entered yet, not
    // that the fund is funded: `0 >= 0` must not read as complete.
    case 'emergency-full': {
      const fullTarget = profile.preferences.necessaryExpenses * profile.preferences.emergencyFundMonths;
      return fullTarget > 0 && profile.preferences.currentEmergencyFund >= fullTarget;
    }
    case 'hsa-max': {
      if (!profile.benefits.hsa.eligible) return false;
      const hsaAnnualContribution = profile.benefits.hsa.currentContribution * 12;
      const limit = limitHsa(profile.benefits.hsa.coverageType, profile.preferences.age);
      return hsaAnnualContribution >= (limit * 0.98);
    }
    case 'roth-ira': {
      const rothContribution = profile.benefits.ira?.currentContributions?.roth || 0;
      const rothAnnualContribution = rothContribution * 12;
      return rothAnnualContribution >= (limitIra(profile.preferences.age) * 0.98);
    }
    case 'additional-401k': {
      if (!profile.benefits.employer401k.available) return false;
      const employee401kContribution = profile.income.gross * profile.benefits.employer401k.currentContribution * 12;
      return employee401kContribution >= (limit401k(profile.preferences.age) * 0.98);
    }
    default:
      return false;
  }
}

function urgent(stepId: string, profile: PaycheckProfile): boolean {
  switch (stepId) {
    case 'high-interest-debt':
      return profile.debts.some(d => d.interestRate > HIGH_INTEREST_THRESHOLD && d.balance > 0);
    case 'employer-match':
      return profile.benefits.employer401k.available &&
             profile.benefits.employer401k.currentContribution < profile.benefits.employer401k.matchLimit;
    default:
      return false;
  }
}

/** The status of one step for a profile; an unknown step id is open. */
export function stepCondition(stepId: string, profile: PaycheckProfile): StepCondition {
  const isNotApplicable = notApplicable(stepId, profile);
  const isComplete = !isNotApplicable && complete(stepId, profile);
  const isUrgent = !isNotApplicable && !isComplete && urgent(stepId, profile);
  const state: StepState = isNotApplicable
    ? 'not-applicable'
    : isComplete
      ? 'complete'
      : isUrgent
        ? 'urgent'
        : 'open';
  return { isNotApplicable, isComplete, isUrgent, state };
}
