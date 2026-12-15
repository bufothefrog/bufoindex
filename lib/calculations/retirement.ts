/**
 * Retirement Planning Calculations
 * Core mathematical functions for retirement planning
 */

import { getBracketsForStatus, getStandardDeductionForStatus } from '@/lib/constants/irs-2026';
import { RetirementConstants } from '@/lib/constants/retirement';
import { formatCurrency } from '@/lib/format';
import { boxMullerRandom, createSeededRng } from '@/lib/utils/random';
import {
  growOneYear,
  scheduleFactor,
  scheduleFutureValue,
  splitSchedule,
} from './contributionSchedule';
import type {
  RetirementScenarioChange,
  RetirementScenarioKind,
  RetirementTrace,
  RetirementTraceAfterTax,
  RetirementTraceMonteCarlo,
  RetirementTraceProjection,
  RetirementTraceReturnSpread,
  RetirementTraceRow,
  RetirementTraceSaveMore,
  RetirementTraceScenario,
  RetirementTraceWithdrawal,
} from './retirementTrace';

export type * from './retirementTrace';

// TDF building-block assumptions (long-run capital market estimates):
// stocks ~10% return / 18% volatility, bonds ~4% return / 6% volatility.
const TDF_STOCK_RETURN = 0.10;
const TDF_BOND_RETURN = 0.04;
const TDF_STOCK_VOLATILITY = 0.18;
const TDF_BOND_VOLATILITY = 0.06;

/** The monthly saving changes the engine reruns the plan with ("save more or less"), dollars a month. */
export const SAVE_MORE_STEPS: readonly number[] = [-1000, -500, 100, 200, 500, 1000];

// The healthcare model's cost rises by this share per year of age from this age on.
const HEALTHCARE_AGE_STEP_FROM = 65;
const HEALTHCARE_AGE_STEP = 0.02;

// Fixed default seed keeps Monte Carlo results reproducible across runs.
const DEFAULT_MONTE_CARLO_SEED = 20260812;

/**
 * Calculate Target Date Fund asset allocation for a specific age.
 * Single source of truth for the glide path — UI components must import this
 * rather than reimplementing their own version.
 */
export function calculateTDFAllocation(age: number) {
  const clampedAge = Math.max(18, Math.min(100, age));

  let stockAllocation: number;
  if (clampedAge <= 25) {
    stockAllocation = 0.90; // 90% stocks when young
  } else if (clampedAge <= 35) {
    stockAllocation = 0.90; // Hold aggressive until 35
  } else if (clampedAge <= 50) {
    // Linear decrease from 90% to 70% between ages 35-50
    stockAllocation = 0.90 - ((clampedAge - 35) / 15) * 0.20;
  } else if (clampedAge <= 65) {
    // Linear decrease from 70% to 40% between ages 50-65
    stockAllocation = 0.70 - ((clampedAge - 50) / 15) * 0.30;
  } else {
    // Linear decrease from 40% to 30% between ages 65-85+
    const ageAfter65 = Math.min(20, clampedAge - 65);
    stockAllocation = 0.40 - (ageAfter65 / 20) * 0.10;
  }

  const bondAllocation = 1 - stockAllocation;

  return {
    stocks: stockAllocation,
    bonds: bondAllocation,
    age: clampedAge
  };
}

/**
 * Calculate TDF blended return for a specific age
 */
export function calculateTDFReturnForAge(age: number): number {
  const allocation = calculateTDFAllocation(age);
  return (allocation.stocks * TDF_STOCK_RETURN) + (allocation.bonds * TDF_BOND_RETURN);
}

/**
 * Calculate TDF blended volatility for a specific age
 */
export function calculateTDFVolatilityForAge(age: number): number {
  const allocation = calculateTDFAllocation(age);
  return Math.sqrt(
    Math.pow(allocation.stocks * TDF_STOCK_VOLATILITY, 2) +
    Math.pow(allocation.bonds * TDF_BOND_VOLATILITY, 2)
  );
}

export type IncomePeriod = 'hourly' | 'biweekly' | 'semimonthly' | 'monthly' | 'yearly';

/** The four federal filing statuses, spelled as the profile stores them. */
export type RetirementFilingStatus = 'single' | 'marriedJoint' | 'marriedSeparate' | 'headOfHousehold';

export const INCOME_PERIOD_MULTIPLIERS: Record<IncomePeriod, number> = {
  hourly: 2080,       // 40 hrs/week × 52 weeks
  biweekly: 26,       // 26 pay periods/year
  semimonthly: 24,    // 24 pay periods/year (twice per month)
  monthly: 12,
  yearly: 1,
};

export function annualizeIncome(amount: number, period: IncomePeriod): number {
  return amount * INCOME_PERIOD_MULTIPLIERS[period];
}

export interface RetirementInputs {
  startingAge: number;
  retirementAge: number;
  lifeExpectancy: number; // Age the projection and simulation run to
  targetIncome: number;
  startingBalance: number;
  currentIncome: number; // Always annual — derived from incomeAmount × period multiplier
  incomeAmount: number;  // Raw user-entered income value
  incomePeriod: IncomePeriod; // Pay period for the entered amount
  /** The TOTAL monthly-equivalent contribution (monthly and yearly parts together). */
  monthlySavings: number;
  necessaryMonthlyExpenses: number;
  accumulationReturn: number;
  retirementReturn: number;
  inflationRate: number;
  socialSecurityAge: number;
  socialSecurityBenefit: number;
  /** false leaves Social Security out of every withdrawal (no offset); absent or true counts it. */
  includeSocialSecurity?: boolean;
  healthcareCostMultiplier: number;
  volatility: number;
  filingStatus: RetirementFilingStatus;
  state: string; // Two-letter state code, used for state income tax
  riskProfile: 'tdf' | 'custom'; // Risk profile: Target Date Fund or Custom
  effectiveTaxRate: number | null;           // null = auto-calculate from income/filing
  estimatedAnnualHealthcareCost: number | null; // null = use default model
  /**
   * Of monthlySavings x 12, the dollars per year that land at the start of
   * each simulated year (lib/calculations/contributionSchedule.ts). Absent,
   * NaN or <= 0 = all monthly. Clamped to [0, 12 x max(0, monthlySavings)]
   * by splitSchedule.
   */
  yearStartSavings?: number;
}

/**
 * One piece of a scenario title: literal text, or a dollar figure with the
 * basis it is computed in and how far from today it is dated, so the display
 * layer can convert it to the active dollar mode before formatting.
 */
export type ScenarioTitlePart =
  | string
  | { amount: number; basis: 'today' | 'nominal'; yearsFromNow: number; roundTo?: 100 | 1000 };

export interface RetirementScenario {
  id: string;
  /** The title with every figure formatted as computed (kept byte-identical for the same inputs). */
  name: string;
  retirementAge: number;
  requiredBalance: number;
  projectedBalance: number;
  monthlyWithdrawal: number;
  successProbability: number;
  yearsOfIncome: number;
  /** The title as parts, present when the name embeds an output figure. */
  title?: readonly ScenarioTitlePart[];
}

export interface RetirementResults {
  scenarios: RetirementScenario[];
  netWorthByAge: { [age: number]: number };
  withdrawalsByAge: { [age: number]: number };
  /**
   * The plan's implied first-year withdrawal rate: inflation-adjusted target
   * income at retirement divided by the projected balance. This is a property
   * of the plan, not a recommendation — compare it against the 4% guideline.
   */
  initialWithdrawalRate: number;
  /** The figures this run used, for a page that prints the math (lib/calculations/retirementTrace.ts). */
  trace: RetirementTrace;
}

/**
 * Validation error carrying per-field messages so the UI can surface them
 * through the store's errors map instead of a raw thrown string.
 */
export class RetirementInputValidationError extends Error {
  readonly fieldErrors: Record<string, string>;

  constructor(fieldErrors: Record<string, string>) {
    super(Object.values(fieldErrors).join(' '));
    this.name = 'RetirementInputValidationError';
    this.fieldErrors = fieldErrors;
  }
}

/**
 * Validate retirement inputs. Returns a map of field name -> error message;
 * an empty map means the inputs are valid.
 */
export function validateRetirementInputs(inputs: RetirementInputs): Record<string, string> {
  const errors: Record<string, string> = {};

  if (inputs.retirementAge <= inputs.startingAge) {
    errors.retirementAge = 'Retirement age must be greater than your current age.';
  }
  if (inputs.lifeExpectancy < inputs.retirementAge) {
    errors.lifeExpectancy = 'Life expectancy must be at least your retirement age.';
  }

  const nonNegativeMoneyFields = [
    ['targetIncome', 'Target income'],
    ['startingBalance', 'Starting balance'],
    ['currentIncome', 'Current income'],
    ['monthlySavings', 'Monthly savings'],
    ['necessaryMonthlyExpenses', 'Necessary monthly expenses'],
    ['socialSecurityBenefit', 'Social Security benefit'],
    ['healthcareCostMultiplier', 'Healthcare cost multiplier'],
  ] as const;

  for (const [field, label] of nonNegativeMoneyFields) {
    if (inputs[field] < 0) {
      errors[field] = `${label} cannot be negative.`;
    }
  }

  if (inputs.estimatedAnnualHealthcareCost !== null && inputs.estimatedAnnualHealthcareCost < 0) {
    errors.estimatedAnnualHealthcareCost = 'Estimated healthcare cost cannot be negative.';
  }
  if (inputs.effectiveTaxRate !== null && inputs.effectiveTaxRate < 0) {
    errors.effectiveTaxRate = 'Effective tax rate cannot be negative.';
  }

  return errors;
}

/**
 * Calculate future value with compound interest
 */
export function futureValue(presentValue: number, rate: number, periods: number): number {
  return presentValue * Math.pow(1 + rate, periods);
}

/**
 * Calculate present value
 */
export function presentValue(futureValue: number, rate: number, periods: number): number {
  return futureValue / Math.pow(1 + rate, periods);
}

/**
 * Calculate future value of annuity (regular payments)
 */
export function futureValueOfAnnuity(payment: number, rate: number, periods: number): number {
  if (rate === 0) return payment * periods;
  return payment * ((Math.pow(1 + rate, periods) - 1) / rate);
}

/**
 * Calculate required balance for retirement
 */
export function calculateRequiredBalance(
  targetIncome: number,
  withdrawalRate: number = RetirementConstants.WITHDRAWAL_RATE
): number {
  return targetIncome / withdrawalRate;
}

/**
 * The inputs the accumulation phase reads: what grows the balance from the
 * starting age to the retirement age. The savings-rate curve
 * (lib/calculations/savingsRate.ts) projects through the same functions.
 */
export type AccumulationInputs = Pick<
  RetirementInputs,
  | 'startingAge'
  | 'retirementAge'
  | 'startingBalance'
  | 'monthlySavings'
  | 'yearStartSavings'
  | 'accumulationReturn'
  | 'riskProfile'
>;

/**
 * Calculate projected balance at retirement with TDF glide path
 */
function calculateProjectedBalanceTDF(inputs: AccumulationInputs): number {
  const schedule = splitSchedule(inputs.monthlySavings, inputs.yearStartSavings);
  let currentBalance = inputs.startingBalance;
  for (let year = 0; year < (inputs.retirementAge - inputs.startingAge); year++) {
    const currentAge = inputs.startingAge + year;
    currentBalance = growOneYear(currentBalance, calculateTDFReturnForAge(currentAge), schedule);
  }
  return currentBalance;
}

/**
 * Calculate projected balance at retirement
 */
export function calculateProjectedBalance(inputs: AccumulationInputs): number {
  // Use TDF-specific calculation if TDF is selected
  if (inputs.riskProfile === 'tdf') {
    return calculateProjectedBalanceTDF(inputs);
  }
  return customProjection(inputs).projectedBalance;
}

/** The custom-profile projection with its two parts, in the engine's own arithmetic. */
function customProjection(inputs: AccumulationInputs): Extract<RetirementTraceProjection, { kind: 'custom' }> {

  // Standard calculation for custom risk profile
  const yearsToRetirement = inputs.retirementAge - inputs.startingAge;
  const monthsToRetirement = yearsToRetirement * 12;

  // Growth of starting balance
  const growthOfStartingBalance = futureValue(
    inputs.startingBalance,
    inputs.accumulationReturn,
    yearsToRetirement
  );

  // Growth of the contributions: the monthly part at the end of each month,
  // the yearly part at the start of each year
  const growthOfContributions = scheduleFutureValue(
    splitSchedule(inputs.monthlySavings, inputs.yearStartSavings),
    inputs.accumulationReturn,
    monthsToRetirement
  );

  return {
    kind: 'custom',
    accumulationReturn: inputs.accumulationReturn,
    months: monthsToRetirement,
    startingBalanceGrowth: growthOfStartingBalance,
    contributionGrowth: growthOfContributions,
    projectedBalance: growthOfStartingBalance + growthOfContributions,
  };
}

/**
 * The plan's implied initial withdrawal rate: inflation-adjusted target income
 * at retirement divided by the projected balance at retirement. Nothing about
 * the number is inherently safe, whatever the conventional "safe withdrawal
 * rate" name suggests — compare it against the 4% guideline.
 */
export function calculateInitialWithdrawalRate(inputs: RetirementInputs): number {
  return initialWithdrawalParts(inputs).rate;
}

function initialWithdrawalParts(inputs: RetirementInputs): RetirementTrace['initialWithdrawal'] {
  const projectedBalance = calculateProjectedBalance(inputs);
  const adjustedIncome = inputs.targetIncome * Math.pow(1 + inputs.inflationRate, inputs.retirementAge - inputs.startingAge);

  const rate = projectedBalance <= 0 ? 0 : adjustedIncome / projectedBalance;
  return { numerator: adjustedIncome, denominator: projectedBalance, rate };
}

/**
 * Calculate Social Security benefits with age adjustments
 */
export function calculateSocialSecurityBenefit(
  baseBenefit: number,
  claimingAge: number
): number {
  const fullRetirementAge = RetirementConstants.SS_FULL_RETIREMENT_AGE;

  if (claimingAge < RetirementConstants.SS_MIN_AGE) return 0;
  if (claimingAge > RetirementConstants.SS_MAX_AGE) claimingAge = RetirementConstants.SS_MAX_AGE;

  if (claimingAge < fullRetirementAge) {
    // SSA two-tier early claiming reduction
    const monthsEarly = (fullRetirementAge - claimingAge) * 12;
    let reductionPercent: number;
    if (monthsEarly <= 36) {
      reductionPercent = monthsEarly * (5 / 9 / 100);
    } else {
      reductionPercent = 36 * (5 / 9 / 100) + (monthsEarly - 36) * (5 / 12 / 100);
    }
    return baseBenefit * (1 - reductionPercent);
  } else if (claimingAge > fullRetirementAge) {
    // Delayed retirement credits
    const yearsDelayed = claimingAge - fullRetirementAge;
    const creditRate = RetirementConstants.SS_CREDIT_RATE * yearsDelayed;
    return baseBenefit * (1 + creditRate);
  }

  return baseBenefit; // Claiming at full retirement age
}

/**
 * Calculate healthcare costs with age adjustments and healthcare-specific inflation.
 * `yearsOfInflation` is the number of years of healthcare inflation to apply to
 * the (today's dollars) base cost; `baseAnnualCost` lets a user-estimated
 * annual cost replace the default model's base cost.
 */
export function calculateHealthcareCosts(
  age: number,
  multiplier: number = 1,
  yearsOfInflation: number = 0,
  baseAnnualCost: number = RetirementConstants.HEALTHCARE_BASE_COST
): number {
  const baseCost = baseAnnualCost * multiplier;
  const inflatedCost = baseCost * Math.pow(1 + RetirementConstants.HEALTHCARE_INFLATION_RATE, yearsOfInflation);
  if (age >= HEALTHCARE_AGE_STEP_FROM) {
    const ageMultiplier = 1 + ((age - HEALTHCARE_AGE_STEP_FROM) * HEALTHCARE_AGE_STEP);
    return inflatedCost * ageMultiplier;
  }
  return inflatedCost;
}

/**
 * Effective federal rate on a year's income for a filing status: the tax from
 * that status's own 2026 brackets after its standard deduction
 * (lib/constants/irs-2026.ts), divided by the income.
 */
export function calculateEffectiveTaxRate(
  annualIncome: number,
  filingStatus: RetirementFilingStatus = 'single'
): number {
  const brackets = getBracketsForStatus(filingStatus);
  const standardDeduction = getStandardDeductionForStatus(filingStatus);
  const taxableIncome = Math.max(0, annualIncome - standardDeduction);
  let totalTax = 0;
  for (const bracket of brackets) {
    if (taxableIncome <= bracket.min) break;
    const taxableInBracket = Math.min(taxableIncome, bracket.max) - bracket.min;
    totalTax += taxableInBracket * bracket.rate;
  }
  return annualIncome > 0 ? totalTax / annualIncome : 0;
}

/**
 * Net amount that must be withdrawn from the portfolio in a given retirement
 * year. `yearsSinceRetirement` = 0 is the first retirement year, during which
 * the retiree is `retirementAge` years old.
 *
 * All money inputs are today's dollars: target income and the Social Security
 * benefit inflate at the general inflation rate from today, while healthcare
 * inflates at HEALTHCARE_INFLATION_RATE from today. The Social Security
 * benefit is claiming-age adjusted and only offsets withdrawals once the
 * retiree reaches socialSecurityAge, and never when includeSocialSecurity is false. The result is floored at zero — Social
 * Security in excess of spending does not grow the portfolio in this model.
 */
function calculateNetAnnualWithdrawal(inputs: RetirementInputs, yearsSinceRetirement: number): number {
  return netAnnualWithdrawalParts(inputs, yearsSinceRetirement).net;
}

function netAnnualWithdrawalParts(inputs: RetirementInputs, yearsSinceRetirement: number): RetirementTraceWithdrawal {
  const age = inputs.retirementAge + yearsSinceRetirement;
  const yearsFromToday = (inputs.retirementAge - inputs.startingAge) + yearsSinceRetirement;

  const incomeNeed = inputs.targetIncome * Math.pow(1 + inputs.inflationRate, yearsFromToday);

  const healthcareCost = calculateHealthcareCosts(
    age,
    inputs.healthcareCostMultiplier,
    yearsFromToday,
    inputs.estimatedAnnualHealthcareCost ?? RetirementConstants.HEALTHCARE_BASE_COST
  );

  let socialSecurityIncome = 0;
  if (inputs.includeSocialSecurity !== false && age >= inputs.socialSecurityAge) {
    socialSecurityIncome =
      calculateSocialSecurityBenefit(inputs.socialSecurityBenefit, inputs.socialSecurityAge) *
      Math.pow(1 + inputs.inflationRate, yearsFromToday);
  }

  return {
    incomeNeed,
    healthcare: healthcareCost,
    socialSecurity: socialSecurityIncome,
    net: Math.max(0, incomeNeed + healthcareCost - socialSecurityIncome),
  };
}

/**
 * Run Monte Carlo simulation for retirement success probability.
 * Seeded by default so repeated runs on the same inputs give the same answer.
 */
export function runMonteCarloSimulation(
  inputs: RetirementInputs,
  runs: number = RetirementConstants.DEFAULT_MONTE_CARLO_RUNS,
  seed: number = DEFAULT_MONTE_CARLO_SEED
): number {
  return monteCarloBatch(inputs, runs, seed).successProbability;
}

/** runMonteCarloSimulation with its counts and the return spread of each spending year. */
function monteCarloBatch(
  inputs: RetirementInputs,
  runs: number,
  seed: number = DEFAULT_MONTE_CARLO_SEED
): RetirementTraceMonteCarlo & { years: RetirementTraceReturnSpread[] } {
  if (runs <= 0) return { runs, successes: 0, successProbability: 0, seed, years: [] };
  const rng = createSeededRng(seed);
  const retirementYears = Math.max(0, inputs.lifeExpectancy - inputs.retirementAge);

  // Everything except the random returns is identical across paths — compute
  // the balance at retirement and the per-year withdrawal/distribution once.
  const balanceAtRetirement = calculateProjectedBalance(inputs);
  const withdrawals: number[] = new Array(retirementYears);
  const meanReturns: number[] = new Array(retirementYears);
  const volatilities: number[] = new Array(retirementYears);
  for (let year = 0; year < retirementYears; year++) {
    const age = inputs.retirementAge + year;
    withdrawals[year] = calculateNetAnnualWithdrawal(inputs, year);
    // TDF plans derive the retirement-phase distribution from the glide path;
    // custom plans use the user-supplied assumptions.
    meanReturns[year] = inputs.riskProfile === 'tdf' ? calculateTDFReturnForAge(age) : inputs.retirementReturn;
    volatilities[year] = inputs.riskProfile === 'tdf' ? calculateTDFVolatilityForAge(age) : inputs.volatility;
  }

  let successfulRuns = 0;
  for (let i = 0; i < runs; i++) {
    if (simulateSingleRetirementPath(balanceAtRetirement, retirementYears, withdrawals, meanReturns, volatilities, rng)) {
      successfulRuns++;
    }
  }

  const years = meanReturns.map((meanReturn, year) => ({
    age: inputs.retirementAge + year,
    meanReturn,
    volatility: volatilities[year],
  }));
  return { runs, successes: successfulRuns, successProbability: successfulRuns / runs, seed, years };
}

/** The batch's counts without the per-year spread (what a scenario's trace keeps). */
function monteCarloCounts(inputs: RetirementInputs, runs: number): RetirementTraceMonteCarlo {
  const batch = monteCarloBatch(inputs, runs);
  return { runs: batch.runs, successes: batch.successes, successProbability: batch.successProbability, seed: batch.seed };
}

/**
 * Simulate a single retirement path with volatility
 */
function simulateSingleRetirementPath(
  balanceAtRetirement: number,
  retirementYears: number,
  withdrawals: number[],
  meanReturns: number[],
  volatilities: number[],
  rng: () => number
): boolean {
  let currentBalance = balanceAtRetirement;

  for (let year = 0; year < retirementYears; year++) {
    // Generate random return based on normal distribution
    const randomReturn = boxMullerRandom(meanReturns[year], volatilities[year], rng);

    // Apply market return, then withdraw
    currentBalance *= (1 + randomReturn);
    currentBalance -= withdrawals[year];

    // If balance goes negative, retirement fails
    if (currentBalance <= 0) {
      return false;
    }
  }

  return true; // Retirement successful if balance remains positive
}

/**
 * Calculate the complete retirement analysis: scenarios, net worth and
 * withdrawals by age, and the initial withdrawal rate
 */
export function calculateRetirementAnalysis(inputs: RetirementInputs): RetirementResults {
  const validationErrors = validateRetirementInputs(inputs);
  if (Object.keys(validationErrors).length > 0) {
    throw new RetirementInputValidationError(validationErrors);
  }

  const scenarios: RetirementScenario[] = [];
  const netWorthByAge: { [age: number]: number } = {};
  const withdrawalsByAge: { [age: number]: number } = {};
  const rows: RetirementTraceRow[] = [];

  // Generate sophisticated scenarios based on user's trajectory
  const projection: RetirementTraceProjection =
    inputs.riskProfile === 'tdf'
      ? { kind: 'tdf', projectedBalance: calculateProjectedBalanceTDF(inputs), firstReturn: 0, lastReturn: 0 }
      : customProjection(inputs);
  const baseProjectedBalance = projection.projectedBalance;
  const yearsToRetirement = inputs.retirementAge - inputs.startingAge;
  const inflationFactor = Math.pow(1 + inputs.inflationRate, yearsToRetirement);
  const inflatedTargetIncome = inputs.targetIncome * inflationFactor;
  const baseRequiredBalance = calculateRequiredBalance(inflatedTargetIncome);
  const balanceRatio = baseProjectedBalance / baseRequiredBalance;
  // Computed once and reused for every "Your Current Plan" scenario below.
  const baseMonteCarlo = monteCarloBatch(inputs, 1000);
  const baseSuccessRate = baseMonteCarlo.successProbability;

  // Determine user's status using unified thresholds
  const userStatus = determineRetirementStatus(balanceRatio, baseSuccessRate);

  // Generate scenarios based on status
  const generated = generateSophisticatedScenarios(inputs, userStatus, baseProjectedBalance, baseRequiredBalance, baseMonteCarlo);
  scenarios.push(...generated.map((entry) => entry.scenario));

  // Net worth progression. netWorthByAge[retirementAge] is the balance at the
  // moment of retirement (pre-withdrawal); growth + withdrawals run from
  // retirementAge + 1 onward, carrying the balance forward year over year.
  // withdrawalsByAge[age] is the net portfolio withdrawal during the year that
  // ends at `age` (income need + healthcare − Social Security, floored at 0).
  const schedule = splitSchedule(inputs.monthlySavings, inputs.yearStartSavings);
  if (inputs.riskProfile === 'tdf') {
    // TDF calculation with year-by-year glide path
    let currentBalance = inputs.startingBalance;
    netWorthByAge[inputs.startingAge] = currentBalance;
    rows.push(startRow(inputs));

    for (let age = inputs.startingAge + 1; age <= inputs.lifeExpectancy; age++) {
      // Glide-path return for the year that just elapsed (start-of-year age)
      const annualReturn = calculateTDFReturnForAge(age - 1);
      if (age <= inputs.retirementAge) {
        // Accumulation phase with monthly compounding (matches calculateProjectedBalanceTDF)
        currentBalance = growOneYear(currentBalance, annualReturn, schedule);
        netWorthByAge[age] = currentBalance;
        rows.push(savingRow(inputs, age, annualReturn, schedule, currentBalance));
      } else {
        const withdrawal = netAnnualWithdrawalParts(inputs, age - inputs.retirementAge - 1);
        const yearWithdrawal = withdrawal.net;

        // Growth first, then withdraw (Trinity Study standard)
        currentBalance = currentBalance * (1 + annualReturn);
        currentBalance = Math.max(0, currentBalance - yearWithdrawal);

        netWorthByAge[age] = currentBalance;
        withdrawalsByAge[age] = yearWithdrawal;
        rows.push(spendingRow(inputs, age, annualReturn, withdrawal, currentBalance));
      }
    }
  } else {
    // Standard calculation for custom risk profile
    let currentBalance = inputs.startingBalance;
    netWorthByAge[inputs.startingAge] = currentBalance;
    rows.push(startRow(inputs));

    for (let age = inputs.startingAge + 1; age <= inputs.lifeExpectancy; age++) {
      if (age <= inputs.retirementAge) {
        // Accumulation phase (closed form; at retirementAge this equals calculateProjectedBalance)
        const yearsFromStart = age - inputs.startingAge;
        currentBalance =
          futureValue(inputs.startingBalance, inputs.accumulationReturn, yearsFromStart) +
          scheduleFutureValue(schedule, inputs.accumulationReturn, yearsFromStart * 12);
        netWorthByAge[age] = currentBalance;
        rows.push(savingRow(inputs, age, inputs.accumulationReturn, schedule, currentBalance));
      } else {
        const withdrawal = netAnnualWithdrawalParts(inputs, age - inputs.retirementAge - 1);
        const yearWithdrawal = withdrawal.net;

        // Growth first, then withdraw (Trinity Study standard)
        currentBalance = currentBalance * (1 + inputs.retirementReturn);
        currentBalance = Math.max(0, currentBalance - yearWithdrawal);

        netWorthByAge[age] = currentBalance;
        withdrawalsByAge[age] = yearWithdrawal;
        rows.push(spendingRow(inputs, age, inputs.retirementReturn, withdrawal, currentBalance));
      }
    }
  }

  const initialWithdrawal = initialWithdrawalParts(inputs);
  const initialWithdrawalRate = initialWithdrawal.rate;

  if (projection.kind === 'tdf') {
    // rows[1] is the first savings year and rows[yearsToRetirement] the last (validation keeps yearsToRetirement >= 1).
    projection.firstReturn = rows[1].returnUsed ?? 0;
    projection.lastReturn = rows[yearsToRetirement].returnUsed ?? 0;
  }

  const trace: RetirementTrace = {
    startingAge: inputs.startingAge,
    retirementAge: inputs.retirementAge,
    lifeExpectancy: inputs.lifeExpectancy,
    yearsSaving: yearsToRetirement,
    yearsSpending: inputs.lifeExpectancy - inputs.retirementAge,
    inflationRate: inputs.inflationRate,
    riskProfile: inputs.riskProfile,
    startingBalance: inputs.startingBalance,
    monthlySavings: inputs.monthlySavings,
    schedule: { monthly: schedule.monthly, yearStart: schedule.yearStart },
    currentIncome: inputs.currentIncome,
    targetIncome: inputs.targetIncome,
    inflationFactor,
    inflatedTargetIncome,
    withdrawalRate: RetirementConstants.WITHDRAWAL_RATE,
    requiredBalance: baseRequiredBalance,
    projection,
    projectedBalance: baseProjectedBalance,
    balanceGap: baseProjectedBalance - baseRequiredBalance,
    balanceRatio,
    status: userStatus,
    initialWithdrawal,
    monteCarlo: baseMonteCarlo,
    afterTax: generated[0].trace.afterTax,
    socialSecurity: socialSecurityTrace(inputs),
    healthcare: {
      source: inputs.estimatedAnnualHealthcareCost === null ? 'model' : 'own',
      baseCost: inputs.estimatedAnnualHealthcareCost ?? RetirementConstants.HEALTHCARE_BASE_COST,
      multiplier: inputs.healthcareCostMultiplier,
      inflationRate: RetirementConstants.HEALTHCARE_INFLATION_RATE,
      ageStepFrom: HEALTHCARE_AGE_STEP_FROM,
      ageStep: HEALTHCARE_AGE_STEP,
    },
    scenarios: generated.map((entry) => entry.trace),
    saveMore: saveMoreRuns(inputs, projection, baseRequiredBalance),
    rows,
    keyPoints: keyPointsOf(inputs, rows),
  };

  return {
    scenarios,
    netWorthByAge,
    withdrawalsByAge,
    initialWithdrawalRate,
    trace,
  };
}

/**
 * The plan with each SAVE_MORE_STEPS change to its monthly saving, the yearly
 * part kept (splitSchedule clamps it to a smaller total). A step that would
 * take the saving below 0 is left out.
 */
function saveMoreRuns(
  inputs: RetirementInputs,
  plan: RetirementTraceProjection,
  requiredBalance: number
): RetirementTraceSaveMore[] {
  return SAVE_MORE_STEPS.filter((delta) => inputs.monthlySavings + delta >= 0).map((delta) => {
    const run: RetirementInputs = { ...inputs, monthlySavings: inputs.monthlySavings + delta };
    // The glide-path returns do not depend on the saving, so a TDF run keeps the plan's.
    const projection: RetirementTraceProjection =
      plan.kind === 'tdf'
        ? { ...plan, projectedBalance: calculateProjectedBalanceTDF(run) }
        : customProjection(run);
    const schedule = splitSchedule(run.monthlySavings, run.yearStartSavings);
    return {
      delta,
      monthlySavings: run.monthlySavings,
      schedule: { monthly: schedule.monthly, yearStart: schedule.yearStart },
      projection,
      projectedBalance: projection.projectedBalance,
      balanceGap: projection.projectedBalance - requiredBalance,
      monteCarlo: monteCarloCounts(run, 1000),
    };
  });
}

function startRow(inputs: RetirementInputs): RetirementTraceRow {
  return {
    age: inputs.startingAge,
    yearsFromNow: 0,
    phase: 'start',
    returnUsed: null,
    contribution: null,
    withdrawal: null,
    balance: inputs.startingBalance,
  };
}

function savingRow(
  inputs: RetirementInputs,
  age: number,
  returnUsed: number,
  schedule: { monthly: number; yearStart: number },
  balance: number
): RetirementTraceRow {
  return {
    age,
    yearsFromNow: age - inputs.startingAge,
    phase: 'saving',
    returnUsed,
    contribution: schedule.yearStart + 12 * schedule.monthly,
    withdrawal: null,
    balance,
  };
}

function spendingRow(
  inputs: RetirementInputs,
  age: number,
  returnUsed: number,
  withdrawal: RetirementTraceWithdrawal,
  balance: number
): RetirementTraceRow {
  return { age, yearsFromNow: age - inputs.startingAge, phase: 'spending', returnUsed, contribution: null, withdrawal, balance };
}

/** The benefit as claimed, and at each claiming age the page offers. */
function socialSecurityTrace(inputs: RetirementInputs): RetirementTrace['socialSecurity'] {
  const choice = (age: number) => ({
    age,
    factor: calculateSocialSecurityBenefit(1, age),
    yearlyBenefit: calculateSocialSecurityBenefit(inputs.socialSecurityBenefit, age),
  });
  return {
    included: inputs.includeSocialSecurity !== false,
    baseBenefit: inputs.socialSecurityBenefit,
    fullRetirementAge: RetirementConstants.SS_FULL_RETIREMENT_AGE,
    claimingAge: inputs.socialSecurityAge,
    factor: calculateSocialSecurityBenefit(1, inputs.socialSecurityAge),
    adjustedBenefit: calculateSocialSecurityBenefit(inputs.socialSecurityBenefit, inputs.socialSecurityAge),
    choices: [
      RetirementConstants.SS_MIN_AGE,
      RetirementConstants.SS_FULL_RETIREMENT_AGE,
      RetirementConstants.SS_MAX_AGE,
    ].map(choice),
  };
}

/**
 * The year-by-year chart's named points. Social Security first offsets the
 * withdrawal of the year that starts at the claiming age, so it is named only
 * when that year is a spending year inside the plan.
 */
function keyPointsOf(inputs: RetirementInputs, rows: readonly RetirementTraceRow[]): RetirementTrace['keyPoints'] {
  const at = (age: number) => rows[age - inputs.startingAge];
  const last = rows[rows.length - 1];
  const depleted = rows.find((row) => row.phase === 'spending' && row.balance <= 0);
  const ssAge = inputs.socialSecurityAge;
  return {
    retirement: { age: inputs.retirementAge, balance: at(inputs.retirementAge).balance },
    socialSecurityStartAge:
      inputs.includeSocialSecurity !== false && ssAge > inputs.retirementAge && ssAge < inputs.lifeExpectancy ? ssAge : null,
    end: { age: last.age, balance: last.balance },
    depletionAge: depleted ? depleted.age : null,
  };
}

/**
 * Classify the plan by its projected-to-required balance ratio and its Monte
 * Carlo success rate. The status picks which scenarios are generated.
 * Exported so its threshold edges can be tested directly.
 */
export function determineRetirementStatus(
  balanceRatio: number,
  successRate: number
): 'exceeding' | 'onTrack' | 'falling' {
  if (balanceRatio >= 1.2 && successRate > 0.85) {
    return 'exceeding';
  }
  if (balanceRatio >= 0.9 && successRate >= 0.70) {
    return 'onTrack';
  }
  return 'falling';
}

/** A generated scenario and its trace, kept together until the filter. */
interface TracedScenario {
  scenario: RetirementScenario;
  trace: RetirementTraceScenario;
}

/**
 * Generate sophisticated scenarios based on user's financial trajectory
 */
function generateSophisticatedScenarios(
  inputs: RetirementInputs,
  status: 'exceeding' | 'onTrack' | 'falling',
  baseProjectedBalance: number,
  baseRequiredBalance: number,
  baseMonteCarlo: RetirementTraceMonteCarlo
): TracedScenario[] {
  const scenarios: TracedScenario[] = [];
  const yearsToRetirement = inputs.retirementAge - inputs.startingAge;
  const inflationFactor = Math.pow(1 + inputs.inflationRate, yearsToRetirement);
  const baseSuccessRate = baseMonteCarlo.successProbability;

  // Helper to compute after-tax monthly withdrawal for a given annual
  // withdrawal. Inputs are today's dollars, so the result is too.
  const afterTaxMonthly = (annualWithdrawal: number): RetirementTraceAfterTax => {
    const effectiveTaxRate = inputs.effectiveTaxRate ?? calculateEffectiveTaxRate(annualWithdrawal, inputs.filingStatus);
    return {
      annual: annualWithdrawal,
      taxRate: effectiveTaxRate,
      taxRateSource: inputs.effectiveTaxRate === null ? 'brackets' : 'entered',
      monthly: (annualWithdrawal / 12) * (1 - effectiveTaxRate),
    };
  };

  // Required balance for the plan's target income at a given retirement age:
  // the income inflated to that year, capitalized at the withdrawal rate.
  // Scenarios that retire at an age other than the plan's must use this rather
  // than baseRequiredBalance, so their required and projected balances are both
  // dated to the same year.
  const requiredBalanceAtAge = (retirementAge: number): number =>
    calculateRequiredBalance(
      inputs.targetIncome * Math.pow(1 + inputs.inflationRate, retirementAge - inputs.startingAge)
    );

  /**
   * Records one scenario: `simulated` is what its Monte Carlo batch ran on,
   * `projectedAtAge` the age its projected balance is dated to.
   */
  const add = (
    scenario: Omit<RetirementScenario, 'monthlyWithdrawal' | 'successProbability'>,
    kind: RetirementScenarioKind,
    simulated: RetirementInputs,
    afterTax: RetirementTraceAfterTax,
    monteCarlo: RetirementTraceMonteCarlo,
    projectedAtAge: number,
    extra: Pick<RetirementTraceScenario, 'affordableIncomeAtRetirement' | 'minimumSavingsNeeded'> = {}
  ): void => {
    // Same key order as before the trace, so the serialized result is unchanged.
    const full: RetirementScenario = {
      id: scenario.id,
      name: scenario.name,
      ...(scenario.title ? { title: scenario.title } : {}),
      retirementAge: scenario.retirementAge,
      requiredBalance: scenario.requiredBalance,
      projectedBalance: scenario.projectedBalance,
      monthlyWithdrawal: afterTax.monthly,
      successProbability: monteCarlo.successProbability,
      yearsOfIncome: scenario.yearsOfIncome,
    };
    const changes: RetirementScenarioChange[] = [];
    if (simulated.retirementAge !== inputs.retirementAge) changes.push('retirementAge');
    if (simulated.monthlySavings !== inputs.monthlySavings) changes.push('monthlySavings');
    if (simulated.targetIncome !== inputs.targetIncome) changes.push('targetIncome');
    scenarios.push({
      scenario: full,
      trace: {
        id: scenario.id,
        kind,
        changes,
        retirementAge: simulated.retirementAge,
        monthlySavings: simulated.monthlySavings,
        yearStartSavings: splitSchedule(simulated.monthlySavings, simulated.yearStartSavings).yearStart,
        targetIncome: simulated.targetIncome,
        requiredBalance: scenario.requiredBalance,
        requiredAtAge: scenario.retirementAge,
        projectedBalance: scenario.projectedBalance,
        projectedAtAge,
        afterTax,
        yearsOfIncome: scenario.yearsOfIncome,
        monteCarlo,
        ...extra,
      },
    });
  };

  const currentPlan = (id: string) =>
    add(
      {
        id,
        name: 'Your Current Plan',
        retirementAge: inputs.retirementAge,
        requiredBalance: baseRequiredBalance,
        projectedBalance: baseProjectedBalance,
        yearsOfIncome: inputs.lifeExpectancy - inputs.retirementAge,
      },
      'plan',
      inputs,
      afterTaxMonthly(inputs.targetIncome),
      { runs: baseMonteCarlo.runs, successes: baseMonteCarlo.successes, successProbability: baseSuccessRate, seed: baseMonteCarlo.seed },
      inputs.retirementAge
    );

  if (status === 'exceeding') {
    // SCENARIO 1: Current Plan (Baseline)
    currentPlan('current-plan-exceeding');

    // SCENARIO 2: Early Retirement Option
    const earliestAge = Math.max(inputs.startingAge + 10, inputs.retirementAge - 5);
    const earlyInputs = { ...inputs, retirementAge: earliestAge };
    const earlyBalance = calculateProjectedBalance(earlyInputs);
    const yearsDifference = inputs.retirementAge - earliestAge;

    if (yearsDifference > 0) {
      add(
        {
          id: 'early-retirement',
          name: `Retire ${yearsDifference} ${yearsDifference === 1 ? 'year' : 'years'} early at ${earliestAge}`,
          retirementAge: earliestAge,
          requiredBalance: requiredBalanceAtAge(earliestAge),
          projectedBalance: earlyBalance,
          yearsOfIncome: inputs.lifeExpectancy - earliestAge,
        },
        'retire-earlier',
        earlyInputs,
        afterTaxMonthly(inputs.targetIncome),
        monteCarloCounts(earlyInputs, 1000),
        earliestAge
      );
    } else {
      // If can't retire early, show increased lifestyle option
      const enhancedIncome = inputs.targetIncome * 1.25;
      const enhancedInflated = enhancedIncome * inflationFactor;
      const enhancedInputs = { ...inputs, targetIncome: enhancedIncome };
      add(
        {
          id: 'enhanced-lifestyle',
          name: `Enhanced lifestyle: ${formatCurrency(Math.round(enhancedIncome / 12 / 100) * 100)}/month`,
          title: [
            'Enhanced lifestyle: ',
            { amount: enhancedIncome / 12, basis: 'today', yearsFromNow: yearsToRetirement, roundTo: 100 },
            '/month',
          ],
          retirementAge: inputs.retirementAge,
          requiredBalance: calculateRequiredBalance(enhancedInflated),
          projectedBalance: baseProjectedBalance,
          yearsOfIncome: inputs.lifeExpectancy - inputs.retirementAge,
        },
        'spend-more',
        enhancedInputs,
        afterTaxMonthly(enhancedIncome),
        monteCarloCounts(enhancedInputs, 1000),
        inputs.retirementAge
      );
    }

    // SCENARIO 3: Conservative spending with wealth building
    const conservativeWithdrawal = inputs.targetIncome * 0.80;
    const conservativeInflated = conservativeWithdrawal * inflationFactor;
    const extraWealth = (baseProjectedBalance * 0.04) - conservativeInflated;
    const retirementYears = inputs.lifeExpectancy - inputs.retirementAge;
    const retirementReturn = inputs.riskProfile === 'tdf'
      ? calculateTDFReturnForAge(inputs.retirementAge)
      : inputs.retirementReturn;
    const totalExtraWealth = extraWealth > 0
      ? futureValueOfAnnuity(extraWealth, retirementReturn, retirementYears)
      : 0;
    const conservativeInputs = { ...inputs, targetIncome: conservativeWithdrawal };

    add(
      {
        id: 'conservative-wealth-building',
        name: `Conservative: ${formatCurrency(Math.round(conservativeWithdrawal / 12 / 100) * 100)}/month, leave ${formatCurrency(Math.round(Math.max(0, totalExtraWealth) / 1000) * 1000)} legacy`,
        title: [
          'Conservative: ',
          { amount: conservativeWithdrawal / 12, basis: 'today', yearsFromNow: yearsToRetirement, roundTo: 100 },
          '/month, leave ',
          {
            amount: Math.max(0, totalExtraWealth),
            basis: 'nominal',
            yearsFromNow: inputs.lifeExpectancy - inputs.startingAge,
            roundTo: 1000,
          },
          ' legacy',
        ],
        retirementAge: inputs.retirementAge,
        requiredBalance: calculateRequiredBalance(conservativeInflated),
        projectedBalance: baseProjectedBalance,
        yearsOfIncome: inputs.lifeExpectancy - inputs.retirementAge,
      },
      'spend-less',
      conservativeInputs,
      afterTaxMonthly(conservativeWithdrawal),
      monteCarloCounts(conservativeInputs, 1000),
      inputs.retirementAge
    );

    // SCENARIO 4: Coast option - reduce current savings
    const reducedSavings = Math.max(500, inputs.monthlySavings * 0.5); // Cut savings in half, minimum $500
    // The yearly share is kept: the yearly part shrinks in proportion
    // (splitSchedule clamps it to the reduced total).
    const yearStartSavings = inputs.yearStartSavings ?? 0;
    const coastInputs: RetirementInputs = {
      ...inputs,
      monthlySavings: reducedSavings,
      yearStartSavings: inputs.monthlySavings > 0 ? (yearStartSavings * reducedSavings) / inputs.monthlySavings : 0,
    };
    const coastBalance = calculateProjectedBalance(coastInputs);
    const monthlySavingsReduction = inputs.monthlySavings - reducedSavings;

    add(
      {
        id: 'coast-mode',
        name: `Coast: Save only ${formatCurrency(reducedSavings)}/month (enjoy extra ${formatCurrency(monthlySavingsReduction)}/month now)`,
        retirementAge: inputs.retirementAge,
        requiredBalance: baseRequiredBalance,
        projectedBalance: coastBalance,
        yearsOfIncome: inputs.lifeExpectancy - inputs.retirementAge,
      },
      'save-less',
      coastInputs,
      afterTaxMonthly(inputs.targetIncome),
      monteCarloCounts(coastInputs, 1000),
      inputs.retirementAge
    );

  } else if (status === 'onTrack') {
    // SCENARIO 1: Current Plan (Baseline)
    currentPlan('current-plan-baseline');

    // SCENARIO 2: Small Improvement (+$500/month)
    const plus500Inputs = { ...inputs, monthlySavings: inputs.monthlySavings + 500 };
    const plus500Balance = calculateProjectedBalance(plus500Inputs);
    const plus500EarlyAge = findEarliestRetirementAge(plus500Inputs, inputs.targetIncome);
    const yearsDifference = Math.abs(inputs.retirementAge - plus500EarlyAge);
    const isEarlier = plus500EarlyAge < inputs.retirementAge;
    const plus500EarlyInputs = { ...plus500Inputs, retirementAge: plus500EarlyAge };

    add(
      {
        id: 'small-improvement',
        name: `Save extra $500/month → Retire ${yearsDifference} ${yearsDifference === 1 ? 'year' : 'years'} ${isEarlier ? 'early' : 'later'}`,
        retirementAge: plus500EarlyAge,
        requiredBalance: requiredBalanceAtAge(plus500EarlyAge),
        projectedBalance: plus500Balance,
        yearsOfIncome: inputs.lifeExpectancy - plus500EarlyAge,
      },
      'save-more',
      plus500EarlyInputs,
      afterTaxMonthly(inputs.targetIncome),
      monteCarloCounts(plus500EarlyInputs, 1000),
      inputs.retirementAge
    );

    // SCENARIO 3: Conservative buffer approach
    const conservativeWithdrawal = inputs.targetIncome * 0.90; // 90% of target for safety buffer
    const conservativeInflated = conservativeWithdrawal * inflationFactor;
    const bufferAmount = inputs.targetIncome - conservativeWithdrawal;
    const conservativeInputs = { ...inputs, targetIncome: conservativeWithdrawal };

    add(
      {
        id: 'conservative-buffer',
        name: `Conservative: ${formatCurrency(Math.round(conservativeWithdrawal / 12 / 100) * 100)}/month with ${formatCurrency(bufferAmount)} annual buffer`,
        title: [
          'Conservative: ',
          { amount: conservativeWithdrawal / 12, basis: 'today', yearsFromNow: yearsToRetirement, roundTo: 100 },
          '/month with ',
          { amount: bufferAmount, basis: 'today', yearsFromNow: yearsToRetirement },
          ' annual buffer',
        ],
        retirementAge: inputs.retirementAge,
        requiredBalance: calculateRequiredBalance(conservativeInflated),
        projectedBalance: baseProjectedBalance,
        yearsOfIncome: inputs.lifeExpectancy - inputs.retirementAge,
      },
      'spend-less',
      conservativeInputs,
      afterTaxMonthly(conservativeWithdrawal),
      monteCarloCounts(conservativeInputs, 1000),
      inputs.retirementAge
    );

  } else { // falling short
    // SCENARIO 1: Current Plan (Baseline)
    currentPlan('current-plan-falling-short');

    // SCENARIO 2: Reality Check - Age
    const actualRetirementAge = findActualRetirementAge(inputs, inputs.targetIncome);
    const realityAgeInputs = { ...inputs, retirementAge: actualRetirementAge };
    const realityAgeBalance = calculateProjectedBalance(realityAgeInputs);
    add(
      {
        id: 'reality-age',
        name: `Work until age ${actualRetirementAge}`,
        retirementAge: actualRetirementAge,
        requiredBalance: requiredBalanceAtAge(actualRetirementAge),
        projectedBalance: realityAgeBalance,
        yearsOfIncome: inputs.lifeExpectancy - actualRetirementAge,
      },
      'work-longer',
      realityAgeInputs,
      afterTaxMonthly(inputs.targetIncome),
      monteCarloCounts(realityAgeInputs, 1000),
      actualRetirementAge
    );

    // SCENARIO 3: Reality Check - Income
    // affordableIncome is in retirement-date dollars (4% of the balance at
    // retirement). Deflate to today's dollars before feeding it back as
    // targetIncome — the simulator re-inflates targetIncome over
    // yearsToRetirement, so passing the retirement-date figure would inflate
    // it twice.
    const affordableIncomeAtRetirement = calculateAffordableIncome(baseProjectedBalance);
    const affordableIncomeToday = affordableIncomeAtRetirement / inflationFactor;
    const realityIncomeInputs = { ...inputs, targetIncome: affordableIncomeToday };
    add(
      {
        id: 'reality-income',
        name: `Live on ${formatCurrency(Math.round(affordableIncomeToday / 12 / 100) * 100)}/month (today's dollars) at ${inputs.retirementAge}`,
        title: [
          'Live on ',
          { amount: affordableIncomeToday / 12, basis: 'today', yearsFromNow: yearsToRetirement, roundTo: 100 },
          `/month at ${inputs.retirementAge}`,
        ],
        retirementAge: inputs.retirementAge,
        requiredBalance: calculateRequiredBalance(affordableIncomeAtRetirement),
        projectedBalance: baseProjectedBalance, // This stays the same - it's what we can afford with current balance
        yearsOfIncome: inputs.lifeExpectancy - inputs.retirementAge,
      },
      'spend-affordable',
      realityIncomeInputs,
      afterTaxMonthly(affordableIncomeToday),
      monteCarloCounts(realityIncomeInputs, 1000),
      inputs.retirementAge,
      { affordableIncomeAtRetirement }
    );

    // SCENARIO 4: Modest Fix (+$500/month)
    const plus500Inputs = { ...inputs, monthlySavings: inputs.monthlySavings + 500 };
    const plus500Balance = calculateProjectedBalance(plus500Inputs);
    const plus500RetirementAge = findActualRetirementAge(plus500Inputs, inputs.targetIncome);
    const plus500AgeInputs = { ...plus500Inputs, retirementAge: plus500RetirementAge };

    add(
      {
        id: 'modest-fix',
        name: `Save extra $500/month → Retire at ${plus500RetirementAge}`,
        retirementAge: plus500RetirementAge,
        requiredBalance: requiredBalanceAtAge(plus500RetirementAge),
        projectedBalance: plus500Balance,
        yearsOfIncome: inputs.lifeExpectancy - plus500RetirementAge,
      },
      'save-more',
      plus500AgeInputs,
      afterTaxMonthly(inputs.targetIncome),
      monteCarloCounts(plus500AgeInputs, 1000),
      inputs.retirementAge
    );

    // SCENARIO 5: Full Solution (only if reasonable)
    const fullAmountNeeded = calculateMinimumSavingsNeeded(inputs, baseRequiredBalance);
    const additionalSavingsNeeded = Math.round(fullAmountNeeded - inputs.monthlySavings);

    // Only show if additional savings needed is reasonable (less than 40% of income)
    if (additionalSavingsNeeded > 0 && additionalSavingsNeeded <= (inputs.currentIncome * 0.4) / 12) {
      const fullSolutionInputs = { ...inputs, monthlySavings: inputs.monthlySavings + additionalSavingsNeeded };
      const fullSolutionBalance = calculateProjectedBalance(fullSolutionInputs);

      add(
        {
          id: 'full-solution',
          name: `Save extra ${formatCurrency(additionalSavingsNeeded)}/month → Meet goal`,
          retirementAge: inputs.retirementAge,
          requiredBalance: baseRequiredBalance,
          projectedBalance: fullSolutionBalance,
          yearsOfIncome: inputs.lifeExpectancy - inputs.retirementAge,
        },
        'save-to-goal',
        fullSolutionInputs,
        afterTaxMonthly(inputs.targetIncome),
        monteCarloCounts(fullSolutionInputs, 1000),
        inputs.retirementAge,
        { minimumSavingsNeeded: fullAmountNeeded }
      );
    }
  }

  // Filter scenarios based on success probability
  // For "exceeding" and "onTrack": only show scenarios with ≥70% success rate
  // For "falling short": show all scenarios to illustrate the problem
  if (status !== 'falling') {
    return scenarios.filter(({ scenario }) =>
      scenario.id.includes('current-plan') || // Always show current plan
      scenario.successProbability >= 0.7      // Only show viable alternatives
    );
  }

  return scenarios;
}

/**
 * Find earliest retirement age at which the plan's projected balance covers
 * the required balance for the (inflated) target income
 */
function findEarliestRetirementAge(inputs: RetirementInputs, targetIncome: number): number {
  const withdrawalRate = 0.04;
  for (let age = Math.max(inputs.startingAge + 10, 40); age < inputs.retirementAge; age++) {
    const modifiedInputs = { ...inputs, retirementAge: age };
    const projectedBalance = calculateProjectedBalance(modifiedInputs);
    const yearsToAge = age - inputs.startingAge;
    const inflatedIncome = targetIncome * Math.pow(1 + inputs.inflationRate, yearsToAge);
    const requiredBalance = inflatedIncome / withdrawalRate;
    if (projectedBalance >= requiredBalance) return age;
  }
  return inputs.retirementAge;
}

/**
 * Calculate what income is affordable with a given balance at retirement.
 * Returns retirement-date dollars (the balance is a retirement-date figure).
 */
function calculateAffordableIncome(projectedBalance: number): number {
  const withdrawalRate = 0.04; // 4% rule
  return projectedBalance * withdrawalRate;
}

/**
 * Find actual retirement age given current trajectory
 */
function findActualRetirementAge(inputs: RetirementInputs, targetIncome: number): number {
  const withdrawalRate = 0.04;
  const maxAge = Math.min(inputs.lifeExpectancy - 5, 75);
  for (let age = inputs.retirementAge; age <= maxAge; age++) {
    const modifiedInputs = { ...inputs, retirementAge: age };
    const projected = calculateProjectedBalance(modifiedInputs);
    const yearsToAge = age - inputs.startingAge;
    const inflatedIncome = targetIncome * Math.pow(1 + inputs.inflationRate, yearsToAge);
    const requiredBalance = inflatedIncome / withdrawalRate;
    if (projected >= requiredBalance) return age;
  }
  return maxAge;
}

/**
 * The TOTAL monthly-equivalent savings needed for the projected balance to
 * reach `requiredBalance` (custom-return closed form), capped at half of the
 * monthly income. The yearly part (yearStartSavings) is kept as it is: its
 * future value comes off the gap first, the monthly stream covers the rest,
 * and the result adds the yearly part back as its monthly equivalent. With no
 * yearly part this is the plain annuity solve. 0 when the starting balance
 * alone reaches the target.
 */
export function calculateMinimumSavingsNeeded(inputs: RetirementInputs, requiredBalance: number): number {
  const yearsToRetirement = inputs.retirementAge - inputs.startingAge;
  const monthsToRetirement = yearsToRetirement * 12;

  // Account for growth of existing balance
  const growthOfStartingBalance = futureValue(inputs.startingBalance, inputs.accumulationReturn, yearsToRetirement);
  const additionalNeeded = requiredBalance - growthOfStartingBalance;

  if (additionalNeeded <= 0) return 0;

  const schedule = splitSchedule(inputs.monthlySavings, inputs.yearStartSavings);
  const rest =
    additionalNeeded -
    scheduleFutureValue({ monthly: 0, yearStart: schedule.yearStart }, inputs.accumulationReturn, monthsToRetirement);
  const monthlyNeeded = rest > 0 ? rest / scheduleFactor(inputs.accumulationReturn, monthsToRetirement, 0) : 0;
  const requiredMonthlySavings = schedule.yearStart > 0 ? monthlyNeeded + schedule.yearStart / 12 : monthlyNeeded;

  // Cap at reasonable maximum (50% of income)
  const maxReasonableSavings = (inputs.currentIncome * 0.5) / 12;
  return Math.min(requiredMonthlySavings, maxReasonableSavings);
}
