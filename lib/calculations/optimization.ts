import {
  PaycheckProfile,
  AllocationItem,
  EmployerBenefits
} from '../types';
import { CONTRIBUTION_LIMITS_2026, ROTH_IRA_PHASEOUT_2026, TOTAL_415C_BY_AGE } from '../constants/irs-2026';
import { calculateIncomeTaxRate, calculateHSATaxRate } from '../utils';
import { floorMonthsToTenth, formatCurrency, formatPercent } from '@/lib/format';
import { paycheckToMonthly, monthlyToPaycheck } from './core';
import type {
  Additional401kFigures,
  EmergencyFundFigures,
  EmployerMatchFigures,
  HighInterestDebtFigures,
  HsaFigures,
  MegaBackdoorFigures,
  PaycheckSkipReason,
  PaycheckStepFigures,
  RothIraFigures,
} from './paycheckTrace';

/**
 * One step's outcome with the figures it computed on the way, for the trace
 * (core.ts records it). Each calculateX below returns only `allocation`.
 */
export interface StepRun<F extends PaycheckStepFigures = PaycheckStepFigures> {
  allocation: AllocationItem | null;
  /** The figures computed before the step stopped or allocated; null when it stopped at once. */
  figures: F | null;
  /** Why no allocation was made; null when one was. */
  skipReason: PaycheckSkipReason | 'no-cash' | null;
  /** Which side of the step's min() set the amount; null without an allocation. */
  binding: 'room' | 'cash' | null;
}

function stopped<F extends PaycheckStepFigures>(
  skipReason: PaycheckSkipReason | 'no-cash',
  figures: F | null = null
): StepRun<F> {
  return { allocation: null, figures, skipReason, binding: null };
}

function allocated<F extends PaycheckStepFigures>(
  allocation: AllocationItem,
  figures: F,
  room: number,
  availableAmount: number
): StepRun<F> {
  return { allocation, figures, skipReason: null, binding: room <= availableAmount ? 'room' : 'cash' };
}

/**
 * Priority attached to each allocation.
 *
 * The values mirror the Financial-Order-of-Operations execution order in
 * core.ts (`calculateOptimalAllocation`) and the step catalogue in
 * lib/constants/financialSteps.ts, so sorting a finished plan by `priority`
 * reproduces the order the steps were actually applied in. Every value is
 * distinct on purpose: with a tie, consumers that sort by priority (e.g. the
 * account-prioritization score in projections.ts, which uses a stable sort)
 * rank by array position instead of by the plan, and the winner of the tie
 * depends on which step happened to be pushed first.
 */
export const ALLOCATION_PRIORITY = {
  employerMatch: 2,
  highInterestDebt: 3,
  emergencyFundCompletion: 4,
  hsa: 5,
  rothIRA: 6,
  additional401k: 7,
  megaBackdoorRoth: 8,
  taxableInvestment: 9,
} as const;

/**
 * Roth IRA phase-out band for a profile's filing status.
 *
 * Head-of-household uses the single band (IRC 408A(c)(3)(B)(ii)); married
 * filing separately has its own, far narrower band.
 */
function getRothPhaseout(
  filingStatus: PaycheckProfile['taxes']['filingStatus']
): { start: number; end: number } {
  switch (filingStatus) {
    case 'marriedJoint':
      return ROTH_IRA_PHASEOUT_2026.marriedFilingJointly;
    case 'marriedSeparate':
      return ROTH_IRA_PHASEOUT_2026.marriedFilingSeparately;
    default:
      return ROTH_IRA_PHASEOUT_2026.single;
  }
}

/**
 * Share of an employee 401k deferral that is pre-tax, and therefore the share
 * that produces a current-year tax saving. Roth deferrals are after-tax; a
 * split election is pro-rated by the traditional/Roth percentages on file.
 */
function preTaxDeferralShare(benefits: EmployerBenefits): number {
  if (benefits.contributionType === 'roth') return 0;
  if (benefits.contributionType === 'split') {
    const traditional = Math.max(0, Number(benefits.traditionalContribution) || 0);
    const roth = Math.max(0, Number(benefits.rothContribution) || 0);
    const total = traditional + roth;
    return total > 0 ? traditional / total : 0.5;
  }
  return 1;
}

/**
 * The emergency-fund step: builds cash to the target months of necessary
 * expenses (preferences.emergencyFundMonths, 3 by default). It is the only
 * emergency step; it runs after the employer match and high-interest debt.
 * Amounts are per paycheck.
 */
export function calculateEmergencyFundCompletion(
  profile: PaycheckProfile,
  availableAmount: number
): AllocationItem | null {
  return traceEmergencyFundCompletion(profile, availableAmount).allocation;
}

/** calculateEmergencyFundCompletion with the figures it computed. */
export function traceEmergencyFundCompletion(
  profile: PaycheckProfile,
  availableAmount: number
): StepRun<EmergencyFundFigures> {
  const monthlyExpenses = profile.preferences.necessaryExpenses;
  const currentEmergencyFund = profile.preferences.currentEmergencyFund;
  const targetMonths = profile.preferences.emergencyFundMonths;
  const targetAmount = monthlyExpenses * targetMonths;
  const apy = profile.preferences.emergencyFundAPY;
  const figures = (needed: number): EmergencyFundFigures => ({
    kind: 'emergency-full',
    monthlyExpenses,
    targetMonths,
    target: targetAmount,
    held: currentEmergencyFund,
    needed,
    apy,
  });

  // A non-positive target means expenses or the target months are 0. A $0
  // goal is not a funded emergency fund, so make no allocation rather than
  // letting `0 >= 0` read as "already complete".
  if (!(targetAmount > 0)) return stopped('no-target', figures(0));

  // Already at target
  if (currentEmergencyFund >= targetAmount) return stopped('no-room', figures(0));

  const amountNeededTotal = targetAmount - currentEmergencyFund;
  const actualAllocation = Math.min(amountNeededTotal, availableAmount);
  
  if (actualAllocation <= 0) return stopped('no-cash', figures(amountNeededTotal));
  
  const currentMonths = currentEmergencyFund / monthlyExpenses;
  const apyLabel = `${(apy * 100).toFixed(1)}%`;
  const frequency = profile.income.frequency;
  const monthlyEquivalent = paycheckToMonthly(actualAllocation, frequency);
  
  return allocated({
    id: 'emergency-fund-completion',
    account: 'Emergency Fund',
    amount: actualAllocation, // Per-paycheck amount
    percentage: actualAllocation / profile.income.netPaycheck,
    priority: ALLOCATION_PRIORITY.emergencyFundCompletion,
    reasoning: `Builds cash from ${floorMonthsToTenth(currentMonths).toFixed(1)} to ${targetMonths} months of necessary expenses, held at ${apyLabel} APY.`,
    taxImpact: 0,
    category: 'emergency_fund',
    monthlyEquivalent,
    annualEquivalent: monthlyEquivalent * 12,
    implementation: actualAllocation >= amountNeededTotal
      ? `Save ${formatCurrency(actualAllocation)} per paycheck to complete the ${targetMonths}-month emergency fund`
      : `Save ${formatCurrency(actualAllocation)} per paycheck toward the ${targetMonths}-month emergency fund (${formatCurrency(amountNeededTotal - actualAllocation)} more needed)`,
  }, figures(amountNeededTotal), amountNeededTotal, availableAmount);
}

/**
 * Calculate optimal employer match contribution
 * Now works with per-paycheck amounts
 */
export function calculateEmployerMatch(
  profile: PaycheckProfile, 
  availableAmount: number
): AllocationItem | null {
  return traceEmployerMatch(profile, availableAmount).allocation;
}

/** calculateEmployerMatch with the figures it computed. */
export function traceEmployerMatch(
  profile: PaycheckProfile,
  availableAmount: number
): StepRun<EmployerMatchFigures> {
  const benefits = profile.benefits.employer401k;
  if (!benefits.available) return stopped('not-available');

  // With a 0% match rate (or a 0% matched-salary limit) there is no match to
  // capture, so this step has nothing to recommend — the deferral would be
  // ordinary unmatched 401k saving, which `calculateAdditional401k` handles
  // further down the order. analysis.ts `analyzeMissedBenefits` already treats
  // a 0% rate as "no missed match"; the two now agree.
  if (benefits.matchPercent <= 0 || benefits.matchLimit <= 0) return stopped('not-available');

  const annualSalary = profile.income.gross * 12;
  const maxMatchContribution = annualSalary * benefits.matchLimit;
  const currentAnnualContribution = annualSalary * benefits.currentContribution;
  
  const additionalContributionNeeded = maxMatchContribution - currentAnnualContribution;
  const monthlyAdditionalContribution = additionalContributionNeeded / 12;
  const frequency = profile.income.frequency;
  const paycheckAdditionalContribution = monthlyToPaycheck(monthlyAdditionalContribution, frequency);

  const preTaxShare = preTaxDeferralShare(benefits);
  const incomeTaxRate = calculateIncomeTaxRate(profile.taxes.federalBracket, profile.taxes.state);
  const figures = (amount: number): EmployerMatchFigures => ({
    kind: 'employer-match',
    matchRate: benefits.matchPercent,
    limitRate: benefits.matchLimit,
    currentRate: benefits.currentContribution,
    annualSalary,
    limitAnnual: maxMatchContribution,
    currentAnnual: currentAnnualContribution,
    shortPerPaycheck: paycheckAdditionalContribution,
    rateAfter: amount <= 0
      ? benefits.currentContribution
      : amount === paycheckAdditionalContribution
        ? benefits.matchLimit
        : benefits.currentContribution + amount / monthlyToPaycheck(annualSalary / 12, frequency),
    matchAdded: amount * benefits.matchPercent,
    preTaxShare,
    incomeTaxRate,
    taxSaving: amount * preTaxShare * incomeTaxRate,
  });
  
  if (paycheckAdditionalContribution <= 0) return stopped('no-room', figures(0));
  
  const actualContribution = Math.min(paycheckAdditionalContribution, availableAmount);
  
  if (actualContribution <= 0) return stopped('no-cash', figures(0));
  
  const monthlyEquivalent = paycheckToMonthly(actualContribution, frequency);

  // Only the pre-tax share of the employee deferral cuts this year's taxes: a
  // Roth election saves nothing today, a split election saves pro-rata.
  const deferralTaxSaving = actualContribution * preTaxShare * incomeTaxRate;

  return allocated({
    id: 'employer-match',
    account: '401k Employer Match',
    amount: actualContribution, // Per-paycheck amount
    percentage: actualContribution / profile.income.netPaycheck,
    priority: ALLOCATION_PRIORITY.employerMatch,
    reasoning: `Employer matches ${formatPercent(benefits.matchPercent)} of contributions up to ${formatPercent(benefits.matchLimit)} of salary`,
    taxImpact: deferralTaxSaving > 0 ? -deferralTaxSaving : 0,
    category: 'employer_match',
    monthlyEquivalent,
    annualEquivalent: monthlyEquivalent * 12,
    implementation: actualContribution === paycheckAdditionalContribution 
      ? `Increase 401k from ${formatPercent(benefits.currentContribution)} to ${formatPercent(benefits.matchLimit)}`
      : `Increase 401k by ${formatCurrency(actualContribution)} per paycheck (${formatCurrency(paycheckAdditionalContribution - actualContribution)} still needed for full match)`,
  }, figures(actualContribution), paycheckAdditionalContribution, availableAmount);
}

/**
 * Determine high-interest debt threshold (simplified 7% rule)
 */
function getHighInterestThreshold(): number {
  return 0.07; // Fixed 7% threshold for all ages
}

/**
 * Calculate high-interest debt payments with Money Guy thresholds
 */
export function calculateHighInterestDebt(
  profile: PaycheckProfile, 
  availableAmount: number
): AllocationItem | null {
  return traceHighInterestDebt(profile, availableAmount).allocation;
}

/** calculateHighInterestDebt with the figures it computed. */
export function traceHighInterestDebt(
  profile: PaycheckProfile,
  availableAmount: number
): StepRun<HighInterestDebtFigures> {
  const threshold = getHighInterestThreshold();
  
  const highInterestDebts = profile.debts.filter(debt => {
    // All debt over 7% is considered high-interest
    return debt.interestRate > threshold;
  });
  
  if (highInterestDebts.length === 0) return stopped('not-available');

  // Sort by interest rate, highest first
  highInterestDebts.sort((a, b) => b.interestRate - a.interestRate);
  const highestRateDebt = highInterestDebts[0];

  const frequency = profile.income.frequency;
  // Minimum payments are stored monthly; availableAmount is per paycheck.
  // Minimum payments belong in must-pay costs (the field's help text), and
  // core.ts takes must-pay costs out before any step runs, so availableAmount
  // is already net of this minimum and all of it can go to the extra payment.
  // The cap keeps the minimum plus the extra at or below the balance, so a
  // balance at or below one minimum payment per paycheck gives no step.
  const minimumPaymentPerPaycheck = monthlyToPaycheck(highestRateDebt.minimumPayment, frequency);
  const room = Math.max(0, highestRateDebt.balance - minimumPaymentPerPaycheck);
  const extraPayment = Math.min(availableAmount, room);
  // Interest avoided can never exceed a full year of interest on the balance
  // itself: once the debt is retired there is nothing left to accrue. Without
  // this cap a payment stream larger than the balance "saves" more than the
  // debt is worth.
  const maxAnnualInterest = Math.max(0, highestRateDebt.balance) * highestRateDebt.interestRate;
  const figures = (annualInterestSaved: number): HighInterestDebtFigures => ({
    kind: 'high-interest-debt',
    name: highestRateDebt.name,
    rate: highestRateDebt.interestRate,
    threshold,
    balance: highestRateDebt.balance,
    minimumMonthly: highestRateDebt.minimumPayment,
    minimumPerPaycheck: minimumPaymentPerPaycheck,
    room,
    annualInterestSaved,
    maxAnnualInterest,
  });

  if (!(extraPayment > 0)) return stopped(room > 0 ? 'no-cash' : 'no-room', figures(0));

  const monthlyEquivalent = paycheckToMonthly(extraPayment, frequency);
  // Average-balance correction: payments reduce balance over the year,
  // so average effective time is ~6 months, not 12
  const uncappedAnnualSavings = monthlyEquivalent * 12 * highestRateDebt.interestRate * 0.5;
  const annualSavings = Math.min(uncappedAnnualSavings, maxAnnualInterest);

  const reasoning = `Paying off debt at ${formatPercent(highestRateDebt.interestRate)} is a certain return at that rate, above typical long-run market assumptions. Clearing this balance avoids up to ${formatCurrency(annualSavings)} of interest a year.`;

  return allocated({
    id: 'high-interest-debt',
    account: `${highestRateDebt.name} (${formatPercent(highestRateDebt.interestRate)})`,
    amount: extraPayment,
    percentage: extraPayment / profile.income.netPaycheck,
    priority: ALLOCATION_PRIORITY.highInterestDebt,
    reasoning: reasoning,
    taxImpact: 0, // Debt payments are not tax-deductible for most consumer debt
    category: 'debt_payoff',
    monthlyEquivalent,
    annualEquivalent: monthlyEquivalent * 12,
    implementation: `Pay extra ${formatCurrency(extraPayment)} per paycheck toward ${highestRateDebt.name} (saves ${formatCurrency(annualSavings)}/year in interest)`,
  }, figures(annualSavings), room, availableAmount);
}

/**
 * Calculate optimal HSA contribution
 */
export function calculateHSAOptimal(
  profile: PaycheckProfile, 
  availableAmount: number
): AllocationItem | null {
  return traceHSAOptimal(profile, availableAmount).allocation;
}

/** calculateHSAOptimal with the figures it computed. */
export function traceHSAOptimal(
  profile: PaycheckProfile,
  availableAmount: number
): StepRun<HsaFigures> {
  const hsa = profile.benefits.hsa;
  if (!hsa.eligible) return stopped('not-available');

  const baseAnnualLimit = hsa.coverageType === 'family'
    ? CONTRIBUTION_LIMITS_2026.hsa.family
    : CONTRIBUTION_LIMITS_2026.hsa.individual;

  // Age-55 catch-up (IRC 223(b)(3)): a flat, non-indexed $1,000 on top of the
  // coverage-tier limit from the year the account holder turns 55.
  const catchUp = profile.preferences.age >= 55 ? CONTRIBUTION_LIMITS_2026.catchUp.hsa : 0;
  const annualLimit = baseAnnualLimit + catchUp;

  // Employer contributions count against the combined IRS cap (IRC 223(b)(4)(B));
  // employerContribution is annual, currentContribution is monthly
  const remainingAnnualRoom = annualLimit - hsa.employerContribution - hsa.currentContribution * 12;

  const frequency = profile.income.frequency;
  const roomPerPaycheck = monthlyToPaycheck(remainingAnnualRoom / 12, frequency);
  // HSA payroll deductions are FICA-exempt (IRC 3121), so include FICA in savings
  const annualGross = profile.income.gross * 12;
  const taxRate = calculateHSATaxRate(profile.taxes.federalBracket, profile.taxes.state, annualGross, profile.taxes.filingStatus);
  const figures = (amount: number): HsaFigures => ({
    kind: 'hsa-max',
    coverage: hsa.coverageType,
    baseLimit: baseAnnualLimit,
    catchUp,
    limit: annualLimit,
    employerAnnual: hsa.employerContribution,
    currentMonthly: hsa.currentContribution,
    room: remainingAnnualRoom,
    roomPerPaycheck,
    beforePerPaycheck: monthlyToPaycheck(hsa.currentContribution, frequency),
    afterPerPaycheck: monthlyToPaycheck(hsa.currentContribution, frequency) + amount,
    taxRate,
    taxSaving: amount * taxRate,
  });

  if (remainingAnnualRoom <= 0) return stopped('no-room', figures(0));

  const recommendedContribution = Math.min(roomPerPaycheck, availableAmount);

  if (recommendedContribution <= 0) return stopped('no-cash', figures(0));

  const taxSavings = recommendedContribution * taxRate;
  const monthlyEquivalent = paycheckToMonthly(recommendedContribution, frequency);

  return allocated({
    id: 'hsa-contribution',
    account: 'HSA Contribution',
    amount: recommendedContribution,
    percentage: recommendedContribution / profile.income.netPaycheck,
    priority: ALLOCATION_PRIORITY.hsa,
    reasoning: 'Triple tax advantage: deductible contributions, tax-free growth, tax-free medical withdrawals',
    taxImpact: -taxSavings,
    category: 'tax_advantaged',
    monthlyEquivalent,
    annualEquivalent: monthlyEquivalent * 12,
    implementation: `Increase HSA by ${formatCurrency(recommendedContribution)} per paycheck (${formatCurrency(monthlyEquivalent * 12)}/year toward the ${formatCurrency(annualLimit)} limit)`,
  }, figures(recommendedContribution), roomPerPaycheck, availableAmount);
}

/**
 * Determine optimal Roth vs Traditional recommendation
 */
export function determineRothVsTraditional(profile: PaycheckProfile): 'roth' | 'traditional' | 'mixed' {
  const age = profile.preferences.age;
  const isPeakEarnings = profile.preferences.isPeakEarnings;
  const currentBracket = profile.taxes.federalBracket;
  const expectedRetirementBracket = profile.preferences.expectedRetirementBracket || (currentBracket * 0.8); // Default to 20% lower

  // Strong Roth preference: Young + not peak earnings
  if (age < 30 && !isPeakEarnings) {
    return 'roth';
  }
  
  // Strong Traditional preference: Peak earnings + higher current bracket
  if (isPeakEarnings && currentBracket > expectedRetirementBracket) {
    return 'traditional';
  }
  
  // Age 50+ - consider tax diversification
  if (age >= 50) {
    return 'mixed';
  }
  
  // Default logic based on tax brackets
  if (currentBracket <= 0.12) {
    return 'roth'; // Low bracket, pay taxes now
  } else if (currentBracket >= 0.24 && currentBracket > expectedRetirementBracket) {
    return 'traditional'; // High bracket, defer taxes
  } else {
    return 'mixed'; // Middle brackets, diversify
  }
}

/**
 * The two brackets the Roth-vs-Traditional rule compares, as printed in the
 * step texts: today's federal bracket and the retirement bracket
 * determineRothVsTraditional uses (the entered one, or 0.8 x today's).
 */
export function bracketComparison(profile: PaycheckProfile): string {
  const currentBracket = profile.taxes.federalBracket;
  const entered = profile.preferences.expectedRetirementBracket;
  const retirementBracket = entered || currentBracket * 0.8;
  const cur = (currentBracket * 100).toFixed(0);
  const ret = (retirementBracket * 100).toFixed(0);
  if (cur === ret) return `${cur}% bracket now and expected in retirement`;
  return entered
    ? `${cur}% bracket now, ${ret}% expected in retirement`
    : `${cur}% bracket now, ${ret}% assumed in retirement`;
}

/** 'Age N (under 30); ' on the under-30 branch of determineRothVsTraditional, else ''. */
function ageLead(profile: PaycheckProfile): string {
  const age = profile.preferences.age;
  return age < 30 && !profile.preferences.isPeakEarnings ? `Age ${age} (under 30); ` : '';
}

/**
 * Calculate Roth IRA contribution with smart Roth vs Traditional logic
 */
export function calculateRothIRA(
  profile: PaycheckProfile, 
  availableAmount: number
): AllocationItem | null {
  return traceRothIRA(profile, availableAmount).allocation;
}

/** calculateRothIRA with the figures it computed. */
export function traceRothIRA(
  profile: PaycheckProfile,
  availableAmount: number
): StepRun<RothIraFigures> {
  const annualIncome = profile.income.gross * 12;
  
  // Check income eligibility for Roth IRA (from single source: lib/constants/irs-2026.ts)
  const phaseout = getRothPhaseout(profile.taxes.filingStatus);
  const rothPhaseoutStart = phaseout.start;
  const rothPhaseoutEnd = phaseout.end;

  const age = profile.preferences.age;
  const baseLimit: number = CONTRIBUTION_LIMITS_2026.ira
    + (age >= 50 ? CONTRIBUTION_LIMITS_2026.catchUp.ira : 0);
  const iraContributions = profile.benefits.ira?.currentContributions;
  const currentMonthly = (iraContributions?.roth ?? 0) + (iraContributions?.traditional ?? 0);
  const frequency = profile.income.frequency;
  const figures = (
    limit: number,
    phaseoutFraction: number | null,
    room: number,
    roomPerPaycheck: number,
    recommendation: RothIraFigures['recommendation'],
    amount = 0
  ): RothIraFigures => ({
    kind: 'roth-ira',
    annualIncome,
    phaseoutStart: rothPhaseoutStart,
    phaseoutEnd: rothPhaseoutEnd,
    baseLimit,
    phaseoutFraction,
    limit,
    currentMonthly,
    room,
    roomPerPaycheck,
    minimum: 50,
    recommendation,
    beforePerPaycheck: monthlyToPaycheck(currentMonthly, frequency),
    afterPerPaycheck: monthlyToPaycheck(currentMonthly, frequency) + amount,
  });
  
  if (annualIncome > rothPhaseoutEnd) return stopped('income', figures(0, null, 0, 0, null)); // Not eligible

  let maxContribution: number = baseLimit;
  let phaseoutFraction: number | null = null;

  // Reduce contribution if in phaseout range
  if (annualIncome > rothPhaseoutStart) {
    const phaseoutAmount = (annualIncome - rothPhaseoutStart) / (rothPhaseoutEnd - rothPhaseoutStart);
    phaseoutFraction = phaseoutAmount;
    maxContribution = Math.floor(maxContribution * (1 - phaseoutAmount));
  }

  // The IRS limit is combined across traditional + Roth IRAs;
  // currentContributions are stored monthly. Profiles restored from older
  // share links or saved state may lack the ira block entirely.
  const existingAnnualContributions =
    ((iraContributions?.roth ?? 0) + (iraContributions?.traditional ?? 0)) * 12;
  const remainingAnnualRoom = maxContribution - existingAnnualContributions;
  const roomPerPaycheck = monthlyToPaycheck(remainingAnnualRoom / 12, frequency);

  if (remainingAnnualRoom <= 0) {
    return stopped('no-room', figures(maxContribution, phaseoutFraction, remainingAnnualRoom, roomPerPaycheck, null));
  }

  const paycheckContribution = Math.min(roomPerPaycheck, availableAmount);

  if (paycheckContribution <= 50) {
    // Don't recommend tiny contributions
    return stopped('below-minimum', figures(maxContribution, phaseoutFraction, remainingAnnualRoom, roomPerPaycheck, null));
  }
  
  // Get smart recommendation
  const recommendation = determineRothVsTraditional(profile);
  const asked = figures(maxContribution, phaseoutFraction, remainingAnnualRoom, roomPerPaycheck, recommendation);
  
  // Only recommend Roth IRA if Roth is preferred or mixed
  if (recommendation === 'traditional') {
    return stopped('traditional-preferred', asked); // Will be handled by Traditional IRA function instead
  }
  
  const cmp = bracketComparison(profile);
  // The three 'roth' branches of determineRothVsTraditional (under 30, a low
  // bracket, the rest) share one sentence; only the age branch leads with it.
  const reasoning = recommendation === 'roth'
    ? `${ageLead(profile)}${cmp}. Roth pays the tax now; Traditional defers it.`
    : `${cmp}. Split between Roth and Traditional, the tax is paid partly now and partly in retirement.`;
  
  const monthlyEquivalent = paycheckToMonthly(paycheckContribution, frequency);

  return allocated({
    id: 'roth-ira',
    account: 'Roth IRA',
    amount: paycheckContribution,
    percentage: paycheckContribution / profile.income.netPaycheck,
    priority: ALLOCATION_PRIORITY.rothIRA,
    reasoning: reasoning,
    taxImpact: 0, // Roth contributions are after-tax
    category: 'tax_advantaged',
    monthlyEquivalent,
    annualEquivalent: monthlyEquivalent * 12,
    implementation: `Contribute ${formatCurrency(paycheckContribution)} per paycheck to Roth IRA (${formatCurrency(monthlyEquivalent * 12)} annually)`,
  }, figures(maxContribution, phaseoutFraction, remainingAnnualRoom, roomPerPaycheck, recommendation, paycheckContribution), roomPerPaycheck, availableAmount);
}

/**
 * Calculate additional 401k contribution beyond match with Roth vs Traditional choice
 */
export function calculateAdditional401k(
  profile: PaycheckProfile,
  availableAmount: number,
  plannedAllocations: AllocationItem[] = []
): AllocationItem | null {
  return traceAdditional401k(profile, availableAmount, plannedAllocations).allocation;
}

/** calculateAdditional401k with the figures it computed. */
export function traceAdditional401k(
  profile: PaycheckProfile,
  availableAmount: number,
  plannedAllocations: AllocationItem[] = []
): StepRun<Additional401kFigures> {
  const benefits = profile.benefits.employer401k;
  if (!benefits.available) return stopped('not-available');

  const annualSalary = profile.income.gross * 12;
  const currentAnnualContribution = annualSalary * benefits.currentContribution;
  const age = profile.preferences.age;
  // SECURE 2.0 super catch-up applies only for ages 60-63; regular catch-up at 50+
  const catchUp = age >= 60 && age <= 63
    ? CONTRIBUTION_LIMITS_2026.catchUp.superCatchUp401k
    : age >= 50
      ? CONTRIBUTION_LIMITS_2026.catchUp['401k']
      : 0;
  const maxAnnualContribution = CONTRIBUTION_LIMITS_2026.traditional401k + catchUp; // Same limit for Roth and Traditional

  const frequency = profile.income.frequency;
  // IRC 402(g) caps elective deferrals per employee per year, across every
  // source. The match step earlier in the plan (core.ts) already recommends
  // additional employee deferral, so this top-up has to net that out on top of
  // the existing payroll election — otherwise the two steps each spend the
  // same room and their sum breaches the limit.
  const plannedAnnualDeferral = plannedAllocations
    .filter(allocation => allocation.category === 'employer_match')
    .reduce(
      (sum, allocation) => sum + paycheckToMonthly(allocation.amount, frequency) * 12,
      0
    );

  const remainingContributionRoom =
    maxAnnualContribution - currentAnnualContribution - plannedAnnualDeferral;
  const roomPerPaycheck = monthlyToPaycheck(remainingContributionRoom / 12, frequency);
  const incomeTaxRate = calculateIncomeTaxRate(profile.taxes.federalBracket, profile.taxes.state);
  const payPerPaycheck = monthlyToPaycheck(annualSalary / 12, frequency);
  const rateBefore = annualSalary > 0 ? benefits.currentContribution + plannedAnnualDeferral / annualSalary : null;
  const figures = (
    amount: number,
    recommendation: Additional401kFigures['recommendation'],
    preTaxShare: number,
    taxSaving: number
  ): Additional401kFigures => ({
    kind: 'additional-401k',
    annualSalary,
    currentRate: benefits.currentContribution,
    currentAnnual: currentAnnualContribution,
    limit: maxAnnualContribution,
    plannedAnnual: plannedAnnualDeferral,
    room: remainingContributionRoom,
    roomPerPaycheck,
    minimum: 50,
    recommendation,
    preTaxShare,
    incomeTaxRate,
    taxSaving,
    rateBefore,
    rateAfter: rateBefore === null ? null : rateBefore + amount / payPerPaycheck,
  });

  if (remainingContributionRoom <= 0) return stopped('no-room', figures(0, null, 0, 0));

  const recommendedContribution = Math.min(roomPerPaycheck, availableAmount);

  if (recommendedContribution <= 50) return stopped('below-minimum', figures(0, null, 0, 0));
  
  // Get smart Roth vs Traditional recommendation
  const recommendation = determineRothVsTraditional(profile);
  
  let accountType: string;
  let reasoning: string;
  let taxImpact: number;
  let preTaxShare: number;
  
  const cmp = bracketComparison(profile);

  if (recommendation === 'roth') {
    accountType = 'Roth 401k';
    reasoning = `${ageLead(profile)}${cmp}. Roth 401k pays the tax now; Traditional defers it.`;
    taxImpact = 0; // Roth contributions are after-tax
    preTaxShare = 0;
  } else if (recommendation === 'traditional') {
    accountType = 'Traditional 401k';
    reasoning = `${cmp}. Traditional 401k defers the tax; Roth would pay it now.`;
    taxImpact = -recommendedContribution * incomeTaxRate;
    preTaxShare = 1;
  } else { // mixed
    accountType = '401k (Roth + Traditional)';
    reasoning = `${cmp}. Split between Roth and Traditional 401k, the tax is paid partly now and partly in retirement.`;
    taxImpact = -recommendedContribution * 0.5 * incomeTaxRate;
    preTaxShare = 0.5;
  }
  
  const monthlyEquivalent = paycheckToMonthly(recommendedContribution, frequency);

  return allocated({
    id: 'additional-401k',
    account: accountType,
    amount: recommendedContribution,
    percentage: recommendedContribution / profile.income.netPaycheck,
    priority: ALLOCATION_PRIORITY.additional401k,
    reasoning: reasoning,
    taxImpact: taxImpact,
    category: 'tax_advantaged',
    monthlyEquivalent,
    annualEquivalent: monthlyEquivalent * 12,
    implementation: `Increase ${accountType} contribution by ${formatCurrency(recommendedContribution)} per paycheck`,
  }, figures(recommendedContribution, recommendation, preTaxShare, taxImpact === 0 ? 0 : -taxImpact), roomPerPaycheck, availableAmount);
}

/**
 * Calculate mega backdoor Roth opportunity for high earners
 */
export function calculateMegaBackdoorRoth(
  profile: PaycheckProfile,
  availableAmount: number,
  plannedAllocations: AllocationItem[] = []
): AllocationItem | null {
  return traceMegaBackdoorRoth(profile, availableAmount, plannedAllocations).allocation;
}

/** calculateMegaBackdoorRoth with the figures it computed. */
export function traceMegaBackdoorRoth(
  profile: PaycheckProfile,
  availableAmount: number,
  plannedAllocations: AllocationItem[] = []
): StepRun<MegaBackdoorFigures> {
  const benefits = profile.benefits.employer401k;
  if (!benefits.available || !benefits.afterTaxAvailable) return stopped('not-available');

  const annualIncome = profile.income.gross * 12;

  // Check income threshold - typically beneficial for higher earners
  // who are above Roth IRA limits
  const megaPhaseout = getRothPhaseout(profile.taxes.filingStatus);

  const annualSalary = profile.income.gross * 12;
  const currentAnnualContribution = annualSalary * benefits.currentContribution;

  // Total 401k limit including after-tax contributions (from lib/constants/irs-2026.ts)
  const age = profile.preferences.age;
  const totalLimit = age >= 60 && age <= 63
    ? TOTAL_415C_BY_AGE.superCatchUp60to63
    : age >= 50
      ? TOTAL_415C_BY_AGE.catchUp50
      : TOTAL_415C_BY_AGE.standard;
  const employerMatch = annualSalary * benefits.matchPercent * Math.min(benefits.matchLimit, benefits.currentContribution);

  // IRC 415(c) caps ALL annual additions — employee deferrals, employer match,
  // and after-tax contributions. The match top-up and additional-401k steps
  // earlier in the same plan already consumed part of that room (same defect
  // class as the 402(g) netting in calculateAdditional401k), so subtract them.
  // A match-step deferral also induces employer matching dollars on top of the
  // employee amount, and those count against 415(c) too.
  const frequency401k = profile.income.frequency;
  const plannedAnnualAdditions = plannedAllocations
    .filter(allocation => allocation.category === 'employer_match' || allocation.id === 'additional-401k')
    .reduce((sum, allocation) => {
      const annual = paycheckToMonthly(allocation.amount, frequency401k) * 12;
      const inducedMatch = allocation.category === 'employer_match' ? annual * benefits.matchPercent : 0;
      return sum + annual + inducedMatch;
    }, 0);

  const remainingAfterTaxRoom =
    totalLimit - currentAnnualContribution - employerMatch - plannedAnnualAdditions;

  const frequency = profile.income.frequency;
  const roomPerPaycheck = monthlyToPaycheck(remainingAfterTaxRoom / 12, frequency);
  const figures: MegaBackdoorFigures = {
    kind: 'mega-backdoor',
    annualIncome,
    incomeFloor: megaPhaseout.end,
    limit: totalLimit,
    currentAnnual: currentAnnualContribution,
    employerMatchAnnual: employerMatch,
    plannedAnnual: plannedAnnualAdditions,
    room: remainingAfterTaxRoom,
    roomPerPaycheck,
    minimum: 100,
  };

  if (annualIncome < megaPhaseout.end) return stopped('income', figures); // Regular Roth IRA is better

  if (remainingAfterTaxRoom <= 0) return stopped('no-room', figures);

  const recommendedContribution = Math.min(roomPerPaycheck, availableAmount);

  if (recommendedContribution <= 100) return stopped('below-minimum', figures); // Only recommend for meaningful amounts

  const monthlyEquivalent = paycheckToMonthly(recommendedContribution, frequency);

  return allocated({
    id: 'mega-backdoor-roth',
    account: 'Mega Backdoor Roth',
    amount: recommendedContribution,
    percentage: recommendedContribution / profile.income.netPaycheck,
    priority: ALLOCATION_PRIORITY.megaBackdoorRoth, // After regular 401k but before taxable
    reasoning: 'After-tax 401k contributions converted to Roth grow untaxed.',
    taxImpact: 0, // After-tax contributions, no immediate tax benefit
    // 'tax_optimization' is the taxonomy the mega-backdoor step uses in
    // lib/constants/financialSteps.ts and lib/utils/stepStatusUtils.ts; tagging
    // it 'tax_advantaged' left the step unable to find its own allocation.
    category: 'tax_optimization',
    monthlyEquivalent,
    annualEquivalent: monthlyEquivalent * 12,
    implementation: `Make after-tax 401k contributions of ${formatCurrency(recommendedContribution)} per paycheck, then convert to Roth`,
  }, figures, roomPerPaycheck, availableAmount);
}

/**
 * Calculate taxable investment recommendation
 */
export function calculateTaxableInvestment(
  profile: PaycheckProfile, 
  availableAmount: number
): AllocationItem | null {
  return traceTaxableInvestment(profile, availableAmount).allocation;
}

/** calculateTaxableInvestment with its (empty) figures; it takes all the cash left. */
export function traceTaxableInvestment(
  profile: PaycheckProfile,
  availableAmount: number
): StepRun {
  if (availableAmount <= 0) return stopped('no-cash');

  const monthlyEquivalent = paycheckToMonthly(availableAmount, profile.income.frequency);

  return {
    allocation: {
      id: 'taxable-investment',
      account: 'Taxable Investment',
      amount: availableAmount,
      percentage: availableAmount / profile.income.netPaycheck,
      priority: ALLOCATION_PRIORITY.taxableInvestment,
      reasoning: 'Money left after the tax-advantaged steps above, invested in a taxable account.',
      taxImpact: 0, // No immediate tax impact
      category: 'investment',
      monthlyEquivalent,
      annualEquivalent: monthlyEquivalent * 12,
      implementation: `Invest ${formatCurrency(availableAmount)} per paycheck in a taxable account`,
    },
    figures: { kind: 'taxable-investment' },
    skipReason: null,
    binding: 'cash',
  };
}

// Low-interest debt (FOO Step 8) is surfaced as a skipped item by
// `analyzeLowInterestDebtStrategy` in lib/calculations/analysis.ts, which
// `identifySkippedOptimizations` calls. A second, never-called implementation
// of the same idea used to live here and has been removed.