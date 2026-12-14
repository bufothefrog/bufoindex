import {
  PaycheckProfile,
  AllocationResult,
  AllocationItem,
  IncomeData
} from '../types';
import {
  traceEmployerMatch,
  traceHSAOptimal,
  traceHighInterestDebt,
  traceEmergencyFundCompletion,
  traceRothIRA,
  traceAdditional401k,
  traceMegaBackdoorRoth,
  traceTaxableInvestment,
  type StepRun,
} from './optimization';
import { identifySkippedOptimizations, skippedItemStep } from './analysis';
import { calculateProjectionsTraced } from './projections';
import { paycheckSummary } from './paycheckSummary';
import { stepCondition, type PaycheckStepId } from './stepStatus';
import type { PaycheckTraceStep } from './paycheckTrace';
import { PAY_FREQUENCY_META } from '../constants/frequency';

/**
 * Paycheck frequency conversion utilities
 */
import { FREQUENCY_MULTIPLIERS } from '../constants/frequency';

/**
 * Convert paycheck amount to monthly amount
 */
export function paycheckToMonthly(paycheckAmount: number, frequency: keyof typeof FREQUENCY_MULTIPLIERS): number {
  return paycheckAmount * FREQUENCY_MULTIPLIERS[frequency];
}

/**
 * Convert monthly amount to per-paycheck amount
 */
export function monthlyToPaycheck(monthlyAmount: number, frequency: keyof typeof FREQUENCY_MULTIPLIERS): number {
  return monthlyAmount / FREQUENCY_MULTIPLIERS[frequency];
}

/**
 * Update legacy income fields from paycheck-based inputs
 */
export function updateLegacyIncomeFields(income: IncomeData): IncomeData {
  // Validate paycheck inputs to prevent NaN
  const grossPaycheck = Number(income.grossPaycheck) || 0;
  const netPaycheck = Number(income.netPaycheck) || 0;

  const monthlyGross = paycheckToMonthly(grossPaycheck, income.frequency);
  const monthlyNet = paycheckToMonthly(netPaycheck, income.frequency);

  // Calculate bonus monthly equivalent with validation
  let monthlyBonus = 0;
  if (income.regularBonus && income.bonusAmount > 0) {
    const bonusAmount = Number(income.bonusAmount) || 0;
    switch (income.bonusFrequency) {
      case 'quarterly':
        monthlyBonus = bonusAmount / 3;
        break;
      case 'annual':
        monthlyBonus = bonusAmount / 12;
        break;
      case 'irregular':
        monthlyBonus = bonusAmount / 12; // Assume annual average
        break;
    }
  }

  // Ensure all calculated values are valid numbers
  const validMonthlyGross = Number.isFinite(monthlyGross) ? monthlyGross : 0;
  const validMonthlyNet = Number.isFinite(monthlyNet) ? monthlyNet : 0;
  const validMonthlyBonus = Number.isFinite(monthlyBonus) ? monthlyBonus : 0;

  return {
    ...income,
    monthlyGross: validMonthlyGross,
    monthlyNet: validMonthlyNet,
    gross: validMonthlyGross,
    net: validMonthlyNet,
    bonusExpected: validMonthlyBonus,
  };
}

/**
 * Main optimization calculation engine
 * Pure function that takes a paycheck profile and returns optimal allocation
 * Now calculates in per-paycheck amounts to match user mental model
 */
export function calculateOptimalAllocation(profile: PaycheckProfile): AllocationResult {
  // Ensure legacy income fields are updated from paycheck-based inputs
  const updatedProfile = {
    ...profile,
    income: updateLegacyIncomeFields(profile.income),
  };

  // Calculate per-paycheck amounts (user's actual paycheck scope)
  const netPaycheck = Number(updatedProfile.income.netPaycheck) || 0;
  const frequency = updatedProfile.income.frequency;

  // Convert necessary expenses and fun money to per-paycheck amounts
  const necessaryExpensesMonthly = Number(updatedProfile.preferences.necessaryExpenses) || 0;
  const necessaryExpensesPerPaycheck = monthlyToPaycheck(necessaryExpensesMonthly, frequency);

  // Fun money: coerce non-finite input to 0 (rather than `|| 0`, which would
  // also swallow a deliberate 0), then treat the maximum as at least the
  // minimum so the reported range is never negative when a user types a
  // maximum below their minimum.
  const rawMinFunMoney = Number(updatedProfile.preferences.funMoney.min);
  const rawMaxFunMoney = Number(updatedProfile.preferences.funMoney.max);
  const minFunMoneyMonthly = Number.isFinite(rawMinFunMoney) ? rawMinFunMoney : 0;
  const maxFunMoneyMonthly = Math.max(
    minFunMoneyMonthly,
    Number.isFinite(rawMaxFunMoney) ? rawMaxFunMoney : 0
  );
  const funMoneyPerPaycheck = monthlyToPaycheck(minFunMoneyMonthly, frequency);

  // Necessary expenses above take-home pay leave nothing to allocate. The
  // clamp below hides that, so record the gap for the UI to report.
  const incomeShortfall = necessaryExpensesPerPaycheck - netPaycheck;

  // Available amount per paycheck (this is what the user actually has to allocate)
  const toPlaceBeforeClamp = netPaycheck - necessaryExpensesPerPaycheck - funMoneyPerPaycheck;
  let availableAmount = Math.max(0, toPlaceBeforeClamp);
  const toPlace = availableAmount;
  const allocations: AllocationItem[] = [];
  
  // Step 2: Execute Financial Order of Operations
  const priorityAllocations: { id: PaycheckStepId; run: () => StepRun }[] = [
    // Employer 401k Match
    { id: 'employer-match', run: () => traceEmployerMatch(updatedProfile, availableAmount) },
    
    // High-Interest Debt (over 7%)
    { id: 'high-interest-debt', run: () => traceHighInterestDebt(updatedProfile, availableAmount) },
    
    // Emergency fund to the target months
    { id: 'emergency-full', run: () => traceEmergencyFundCompletion(updatedProfile, availableAmount) },
    
    // Step 5: Roth IRA & HSA Max (tax-free growth)
    { id: 'hsa-max', run: () => traceHSAOptimal(updatedProfile, availableAmount) }, // HSA first - triple tax advantage
    { id: 'roth-ira', run: () => traceRothIRA(updatedProfile, availableAmount) }, // Smart Roth vs Traditional
    
    // Step 6: Max Retirement Accounts (401k/403b). The allocations made so far
    // are passed through so the top-up nets out the employee deferral the
    // match step already recommended (IRC 402(g) is a single annual limit).
    { id: 'additional-401k', run: () => traceAdditional401k(updatedProfile, availableAmount, allocations) },
    
    // Step 6.5: Mega Backdoor Roth (high earners only)
    { id: 'mega-backdoor', run: () => traceMegaBackdoorRoth(updatedProfile, availableAmount, allocations) },
    
    // Step 7: Hyper-Accumulation (taxable investing)
    { id: 'taxable-investment', run: () => traceTaxableInvestment(updatedProfile, availableAmount) },
    
    // Step 8: Low-Interest Debt (under 7%) - rarely pay off early
    // Handled by the opportunity analysis as optional
  ];
  
  // Execute allocations in priority order. Every step is recorded for the
  // trace; the ones after the money runs out are marked as not run.
  const traceSteps: PaycheckTraceStep[] = [];
  let outOfMoney = false;
  for (let i = 0; i < priorityAllocations.length; i++) {
    const { id, run } = priorityAllocations[i];
    const traceStep: PaycheckTraceStep = {
      id,
      state: stepCondition(id, updatedProfile).state,
      ran: false,
      cashBefore: availableAmount,
      cashAfter: availableAmount,
      allocationIndex: null,
      binding: null,
      skipReason: null,
      noteIds: [],
      figures: null,
    };
    traceSteps.push(traceStep);
    if (outOfMoney || availableAmount <= 0) {
      outOfMoney = true;
      continue;
    }

    const outcome = run();
    const allocation = outcome.allocation;
    traceStep.ran = true;
    traceStep.figures = outcome.figures;
    if (allocation && allocation.amount > 0 && allocation.amount <= availableAmount) {
      traceStep.allocationIndex = allocations.length;
      traceStep.binding = outcome.binding;
      allocations.push(allocation);
      availableAmount -= allocation.amount;
    } else {
      // 'no-cash' cannot happen here: a step runs only with money left.
      traceStep.skipReason = outcome.skipReason === 'no-cash' || outcome.skipReason === null
        ? 'no-room'
        : outcome.skipReason;
    }
    traceStep.cashAfter = availableAmount;
  }

  // Step 3: Identify optimization opportunities and deprioritized items
  const skippedItems = identifySkippedOptimizations(updatedProfile, allocations);
  const otherNoteIds: string[] = [];
  for (const item of skippedItems) {
    const stepId = skippedItemStep(item.id);
    const owner = stepId ? traceSteps.find((step) => step.id === stepId) : undefined;
    if (owner) owner.noteIds.push(item.id);
    else otherNoteIds.push(item.id);
  }

  // Step 4: Calculate future projections
  const { projections, trace: projectionTrace } = calculateProjectionsTraced(updatedProfile, allocations);

  const placed = allocations.reduce((sum, allocation) => sum + allocation.amount, 0);

  return {
    allocations,
    skippedItems,
    projections,
    funMoneyAllocated: minFunMoneyMonthly, // Keep monthly for compatibility
    funMoneyRange: {
      min: minFunMoneyMonthly,
      max: maxFunMoneyMonthly,
      difference: maxFunMoneyMonthly - minFunMoneyMonthly,
    },
    remainingAmount: availableAmount, // Now per-paycheck amount
    // Only present when necessary expenses genuinely outrun the paycheck, so
    // consumers can treat its absence as "no shortfall".
    ...(incomeShortfall > 0 ? { incomeShortfall } : {}),
    paycheckContext: {
      netPaycheck,
      frequency,
      necessaryExpensesPerPaycheck,
      funMoneyPerPaycheck,
      availablePerPaycheck: availableAmount,
    },
    trace: {
      pay: {
        ...paycheckSummary(updatedProfile),
        gross: updatedProfile.income.grossPaycheck,
        net: netPaycheck,
      },
      frequency,
      periodsPerYear: PAY_FREQUENCY_META[frequency].perYear,
      necessary: { monthly: necessaryExpensesMonthly, perPaycheck: necessaryExpensesPerPaycheck },
      funMoney: { monthly: minFunMoneyMonthly, perPaycheck: funMoneyPerPaycheck },
      toPlaceBeforeClamp,
      toPlace,
      steps: traceSteps,
      placed,
      leftover: availableAmount,
      otherNoteIds,
      projection: projectionTrace,
    },
  };
}

/**
 * Get default profile for new users
 */
export function getDefaultProfile(): PaycheckProfile {
  return {
    income: {
      // Paycheck-based inputs (user-facing)
      grossPaycheck: 2500,
      netPaycheck: 1900,
      frequency: 'bi-weekly',
      
      // Bonus tracking
      regularBonus: false,
      bonusAmount: 0,
      bonusFrequency: 'annual',
      
      // Calculated monthly values
      monthlyGross: 5417, // 2500 * 2.17
      monthlyNet: 4123,   // 1900 * 2.17
      
      // Short names for monthlyGross and monthlyNet, plus the monthly bonus
      gross: 5417,
      net: 4123,
      bonusExpected: 0,
    },
    taxes: {
      federalBracket: 0.22,
      state: 'CA',
      filingStatus: 'single',
      currentWithholding: {
        federal: 800,
        state: 200,
        fica: 382,
      },
    },
    benefits: {
      employer401k: {
        available: true,
        matchPercent: 0.50,
        matchLimit: 0.06,
        currentContribution: 0.03,
        contributionType: 'traditional',
        traditionalContribution: 0.03,
        rothContribution: 0.00,
        afterTaxAvailable: false,
        currentYTD: 0,
      },
      hsa: {
        eligible: false,
        employerContribution: 0,
        currentContribution: 0,
        currentYTD: 0,
        coverageType: 'individual',
        investmentStrategy: false,
      },
      ira: {
        hasIRA: false,
        accountTypes: {
          traditional: false,
          roth: false,
        },
        currentContributions: {
          traditional: 0,
          roth: 0,
        },
        currentBalances: {
          traditional: 0,
          roth: 0,
        },
      },
      other: {
        fsaElection: 0,
        transitBenefits: 0,
        lifeInsurance: 0,
      },
    },
    debts: [],
    preferences: {
      emergencyFundMonths: 3,
      currentEmergencyFund: 0,
      emergencyFundAPY: 0.04, // 4.0% HYSA
      necessaryExpenses: 2500,
      funMoney: {
        min: 300,
        max: 600,
        current: 450,
      },
      age: 30,
      hasTaxableAccount: false,
      taxableAccountContribution: 0,
      investedBalance: 0,
      isPeakEarnings: false,
      expectedRetirementBracket: 0.12, // Optional, defaults to 12% bracket
      riskTolerance: 'moderate',
      optimizationGoal: 'balanced',
    },
    version: '1.0',
    lastUpdated: Date.now(),
    source: 'user_input',
  };
}

/**
 * Calculate compound growth
 */
export function calculateCompoundGrowth(principal: number, rate: number, years: number): number {
  // Validate inputs to prevent NaN
  const validPrincipal = Number.isFinite(principal) ? principal : 0;
  const validRate = Number.isFinite(rate) ? rate : 0;
  const validYears = Number.isFinite(years) ? Math.max(0, years) : 0;
  
  if (validPrincipal <= 0) {
    return 0;
  }

  const result = validPrincipal * Math.pow(1 + validRate, validYears);
  return Number.isFinite(result) ? result : 0;
}

/**
 * Calculate opportunity cost of keeping money in low-yield investments
 */
export function calculateOpportunityCost(amount: number, years: number, lowYield = 0.02, highYield = 0.07): number {
  const lowGrowth = calculateCompoundGrowth(amount, lowYield, years);
  const highGrowth = calculateCompoundGrowth(amount, highYield, years);
  return highGrowth - lowGrowth;
}