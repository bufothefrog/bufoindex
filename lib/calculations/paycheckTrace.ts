/**
 * The paycheck engine's trace: the numbers one run of calculateOptimalAllocation
 * (core.ts) used, recorded where the engine computes them, so a page can
 * print the math without recomputing it. Raw floats, no rounding, no text.
 * Plain data, serializable. Money is per paycheck unless a field says monthly
 * or annual; rates are decimals (0.06 = 6%).
 */

import type { PaycheckSummary } from './paycheckSummary';
import type { PaycheckStepId, StepState } from './stepStatus';

/** A monthly input and the per-paycheck amount the engine converted it to. */
export interface PaycheckTracePeriodAmount {
  monthly: number;
  /** monthly / paychecks per month (core.ts monthlyToPaycheck). */
  perPaycheck: number;
}

/** Why a step that ran made no allocation. */
export type PaycheckSkipReason =
  /** No plan, no match offered, not eligible, or no qualifying debt. */
  | 'not-available'
  /** Already at the match, target or limit. */
  | 'no-room'
  /** The emergency-fund target is $0 (no expenses or no months). */
  | 'no-target'
  /** Roth IRA: income above the phase-out. Mega backdoor: income below the Roth IRA phase-out end. */
  | 'income'
  /** The amount came to no more than the step's minimum. */
  | 'below-minimum'
  /** Roth IRA: the Roth-vs-Traditional rule chose Traditional. */
  | 'traditional-preferred'
  /** No cash to place; only when a step function is called directly, since the engine stops at $0. */
  | 'no-cash';

export interface EmployerMatchFigures {
  kind: 'employer-match';
  matchRate: number;
  /** Share of salary the employer matches up to. */
  limitRate: number;
  /** The employee's current deferral rate. */
  currentRate: number;
  annualSalary: number;
  /** annualSalary x limitRate. */
  limitAnnual: number;
  /** annualSalary x currentRate. */
  currentAnnual: number;
  /** (limitAnnual - currentAnnual) / 12, per paycheck. */
  shortPerPaycheck: number;
  /** The deferral rate once the amount is added (limitRate when the whole gap is filled). */
  rateAfter: number;
  /** amount x matchRate: the employer match the added deferral earns, per paycheck. */
  matchAdded: number;
  /** Share of the deferral that is pre-tax (1 traditional, 0 Roth, pro rata split). */
  preTaxShare: number;
  /** Federal plus state income-tax rate the saving is priced at. */
  incomeTaxRate: number;
  /** amount x preTaxShare x incomeTaxRate. */
  taxSaving: number;
}

export interface HighInterestDebtFigures {
  kind: 'high-interest-debt';
  /** The highest-rate debt above the threshold, the one paid down. */
  name: string;
  rate: number;
  /** Rates above this count as high-interest. */
  threshold: number;
  balance: number;
  minimumMonthly: number;
  minimumPerPaycheck: number;
  /** max(0, balance - minimumPerPaycheck): the most extra a paycheck can pay. */
  room: number;
  /** min(amount x paychecks per year x rate x 0.5, maxAnnualInterest). */
  annualInterestSaved: number;
  /** balance x rate: a full year of interest, the cap on annualInterestSaved. */
  maxAnnualInterest: number;
}

export interface EmergencyFundFigures {
  kind: 'emergency-full';
  monthlyExpenses: number;
  targetMonths: number;
  /** monthlyExpenses x targetMonths. */
  target: number;
  held: number;
  /** target - held (only when held is below target). */
  needed: number;
  apy: number;
}

export interface HsaFigures {
  kind: 'hsa-max';
  coverage: 'individual' | 'family';
  /** The coverage tier's limit. */
  baseLimit: number;
  /** The age-55 catch-up (0 below 55). */
  catchUp: number;
  /** baseLimit + catchUp. */
  limit: number;
  employerAnnual: number;
  /** The employee's current contribution, monthly. */
  currentMonthly: number;
  /** limit - employerAnnual - currentMonthly x 12. */
  room: number;
  /** room / 12, per paycheck. */
  roomPerPaycheck: number;
  /** currentMonthly per paycheck: the contribution before the change. */
  beforePerPaycheck: number;
  /** beforePerPaycheck + the amount: the contribution after it. */
  afterPerPaycheck: number;
  /** Income tax plus FICA rate the saving is priced at. */
  taxRate: number;
  /** amount x taxRate. */
  taxSaving: number;
}

export interface RothIraFigures {
  kind: 'roth-ira';
  /** Gross pay a year, tested against the phase-out. */
  annualIncome: number;
  phaseoutStart: number;
  phaseoutEnd: number;
  /** The IRA limit with the age-50 catch-up, before any phase-out. */
  baseLimit: number;
  /** (annualIncome - start) / (end - start) inside the phase-out, else null. */
  phaseoutFraction: number | null;
  /** baseLimit, or floor(baseLimit x (1 - phaseoutFraction)) inside the phase-out. */
  limit: number;
  /** Current Roth plus Traditional IRA contributions, monthly. */
  currentMonthly: number;
  /** limit - currentMonthly x 12. */
  room: number;
  /** room / 12, per paycheck. */
  roomPerPaycheck: number;
  /** An amount at or below this is not recommended. */
  minimum: number;
  /** The Roth-vs-Traditional rule's answer (null when the step stopped before asking). */
  recommendation: 'roth' | 'traditional' | 'mixed' | null;
  /** currentMonthly per paycheck: the contribution before the change. */
  beforePerPaycheck: number;
  /** beforePerPaycheck + the amount: the contribution after it. */
  afterPerPaycheck: number;
}

export interface Additional401kFigures {
  kind: 'additional-401k';
  annualSalary: number;
  currentRate: number;
  /** annualSalary x currentRate. */
  currentAnnual: number;
  /** The 402(g) limit with any catch-up. */
  limit: number;
  /** The match step's added deferral, a year. */
  plannedAnnual: number;
  /** limit - currentAnnual - plannedAnnual. */
  room: number;
  /** room / 12, per paycheck. */
  roomPerPaycheck: number;
  minimum: number;
  recommendation: 'roth' | 'traditional' | 'mixed' | null;
  /** Share of the amount priced as pre-tax: 1 traditional, 0.5 mixed, 0 Roth. */
  preTaxShare: number;
  incomeTaxRate: number;
  /** amount x preTaxShare x incomeTaxRate. */
  taxSaving: number;
  /** The deferral rate before this step: currentRate plus the match step's addition (null without salary). */
  rateBefore: number | null;
  /** rateBefore plus this step's amount as a share of pay (null without salary). */
  rateAfter: number | null;
}

export interface MegaBackdoorFigures {
  kind: 'mega-backdoor';
  annualIncome: number;
  /** Income below this (the Roth IRA phase-out end) skips the step. */
  incomeFloor: number;
  /** The 415(c) annual-additions limit for the age. */
  limit: number;
  currentAnnual: number;
  /** The match the current deferral earns, a year. */
  employerMatchAnnual: number;
  /** Earlier steps' 401(k) additions, a year, with the match they induce. */
  plannedAnnual: number;
  /** limit - currentAnnual - employerMatchAnnual - plannedAnnual. */
  room: number;
  roomPerPaycheck: number;
  minimum: number;
}

export interface TaxableFigures {
  kind: 'taxable-investment';
}

export type PaycheckStepFigures =
  | EmployerMatchFigures
  | HighInterestDebtFigures
  | EmergencyFundFigures
  | HsaFigures
  | RothIraFigures
  | Additional401kFigures
  | MegaBackdoorFigures
  | TaxableFigures;

/** One step of the order of operations, as this run met it. */
export interface PaycheckTraceStep {
  id: PaycheckStepId;
  /** The status rule's outcome (stepStatus.ts stepCondition); depends on the profile only. */
  state: StepState;
  /** False when the money ran out before this step, so it was never evaluated. */
  ran: boolean;
  /** Money left to place just before the step. */
  cashBefore: number;
  /** Money left to place just after it. */
  cashAfter: number;
  /** Index into result.allocations of the allocation the step made, or null. */
  allocationIndex: number | null;
  /** Which side of the engine's min() set the amount: the step's room or the cash left; null without an allocation. */
  binding: 'room' | 'cash' | null;
  /** Why a step that ran made no allocation; null when it made one or did not run. */
  skipReason: PaycheckSkipReason | null;
  /** Ids of result.skippedItems that belong to this step. */
  noteIds: string[];
  /** The figures the step computed before it stopped or allocated; null when it stopped at once or did not run. */
  figures: PaycheckStepFigures | null;
}

/** One side of the 10-year comparison: annual dollars by where they land, and the result. */
export interface PaycheckTraceProjectionPath {
  /** Existing payroll deferral a year (both paths). */
  deferral: number;
  /** Plan only: the match step's added deferral a year (0 today). */
  extraDeferral: number;
  /** Employer match a year on deferral + extraDeferral. */
  match: number;
  /** Plan only: the allocations' tax savings a year, invested (0 today). */
  taxSavings: number;
  /** Saved out of take-home a year: today 10% of the leftover, the plan every allocation. */
  fromTakeHome: number;
  /** Invested at the market return a year. */
  market: number;
  /** Held as cash a year. */
  cash: number;
  /** Extra debt principal a year. */
  debt: number;
  /** market + cash + debt: all dollars a year to net worth. */
  total: number;
  /** Net worth after the horizon. */
  tenYear: number;
}

export interface PaycheckTraceProjection {
  years: number;
  marketReturn: number;
  /** The emergency-fund APY, or the default when none is set. */
  cashReturn: number;
  /** The highest debt rate, or the market return with no debt. */
  debtReturn: number;
  /** Emergency fund plus invested balance less debts, grown on both paths. */
  startingNetWorth: number;
  /** Take-home less necessary expenses and fun money, a year (projections.ts annualDiscretionaryIncome). */
  leftoverAnnual: number;
  /** Share of leftoverAnnual assumed saved today. */
  baselineSavingRate: number;
  current: PaycheckTraceProjectionPath;
  plan: PaycheckTraceProjectionPath;
  /** plan.tenYear - current.tenYear (projections.improvement.tenYear). */
  difference: number;
}

export interface PaycheckTrace {
  /** The gross-to-take-home breakdown (paycheckSummary) with the two pay inputs. */
  pay: PaycheckSummary & { gross: number; net: number };
  frequency: 'weekly' | 'bi-weekly' | 'semi-monthly' | 'monthly';
  /** Paychecks a year (52, 26, 24, 12): the conversion's divisor, written as x 12 / periodsPerYear. */
  periodsPerYear: number;
  necessary: PaycheckTracePeriodAmount;
  /** The fun-money minimum, the amount set aside. */
  funMoney: PaycheckTracePeriodAmount;
  /** net - necessary - fun money, before the clamp at 0 (negative with a shortfall). */
  toPlaceBeforeClamp: number;
  /** max(0, toPlaceBeforeClamp): the money the steps divide. */
  toPlace: number;
  /** Every step, in the engine's order, whether it ran or not. */
  steps: PaycheckTraceStep[];
  /** Sum of the allocations. */
  placed: number;
  /** Money no step took (result.remainingAmount). */
  leftover: number;
  /** Ids of result.skippedItems that belong to no step (low-interest debt). */
  otherNoteIds: string[];
  projection: PaycheckTraceProjection;
}
