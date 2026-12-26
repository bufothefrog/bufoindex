/**
 * Priorities: which money lever is worth working on now, by its size on the
 * visitor's own numbers. Four levers in the paycheck allocator's order (the
 * employer match, debt above the high-interest line, the emergency fund,
 * retirement saving), then three portfolio chores priced from published
 * estimates so their size can be compared with the levers. The retirement
 * lever reruns the retirement engine. Returns a trace the page prints. Pure.
 */

import {
  ASSET_LOCATION_VALUE_MAX,
  FIDELITY_SAVINGS_GUIDE,
  LOW_COST_FUNDS_VALUE,
  MAX_SEARCH_RATE,
  REBALANCING_VALUE_MAX,
  SEARCH_STEP,
} from '@/lib/constants/priorities';
import { calculateRetirementAnalysis, type RetirementInputs } from './retirement';

export interface PrioritiesInputs {
  /** Gross pay a year. */
  pay: number;
  /** Invested for retirement so far. */
  saved: number;
  /** What the visitor puts in the workplace plan a year. */
  yourPerYear: number;
  /** Saved a year outside the workplace plan (IRA, taxable). */
  otherPerYear: number;
  /** The employer matches the visitor's contribution up to this share of pay. */
  matchUpTo: number;
  /** Employer dollars per visitor dollar inside the match (1 = dollar for dollar). */
  matchRatio: number;
  mustPayMonthly: number;
  emergencyFund: number;
  /** Target size of the emergency fund in months of must-pay costs. */
  emergencyMonths: number;
  /** Total balance of debt above the high-interest line. */
  highInterestDebt: number;
  /** The yearly rate that debt costs. */
  debtRate: number;
  /** Share of runs that must last for saving to count as on track. */
  onTrackAt: number;
  /** The retirement run; its monthlySavings and yearStartSavings are set from the rates above. */
  retirement: RetirementInputs;
}

export type LeverId = 'match' | 'debt' | 'emergency' | 'saving';
export type LeverState = 'done' | 'now' | 'next';

export interface MatchTrace {
  /** What the visitor must put in a month to get the whole match. */
  fullPerMonth: number;
  matchedRate: number;
  missedRate: number;
  /** Employer dollars a year left on the table. */
  missedPerYear: number;
}

export interface DebtTrace {
  balance: number;
  rate: number;
  interestPerYear: number;
}

export interface EmergencyTrace {
  months: number;
  target: number;
  have: number;
  short: number;
}

export interface SavingTrace {
  /** The workplace plan, the employer and the rest, a year. */
  yourPerYear: number;
  matchPerYear: number;
  otherPerYear: number;
  /** All of it as a share of pay. */
  totalRate: number;
  totalPerYear: number;
  successes: number;
  runs: number;
  chance: number;
  lifeExpectancy: number;
  retirementAge: number;
  onTrackAt: number;
  /** The lowest total rate (in SEARCH_STEP steps) whose chance reaches onTrackAt; null when already there or out of reach. */
  neededRate: number | null;
  neededChance: number | null;
  /** Extra dollars a year to reach neededRate. */
  extraPerYear: number | null;
  /** True when even MAX_SEARCH_RATE does not reach onTrackAt. */
  outOfReach: boolean;
  /** Fidelity's rule-of-thumb rate for the visitor's age, or null past its table. */
  guideRate: number | null;
}

export interface LeverTrace {
  id: LeverId;
  state: LeverState;
  /** Dollars a year the lever is worth, or null for the emergency fund (a cushion, not a return). */
  perYear: number | null;
}

export type ChoreId = 'fees' | 'rebalancing' | 'placement';

export interface ChoreTrace {
  id: ChoreId;
  balance: number;
  rateLow: number;
  rateHigh: number;
  perYearLow: number;
  perYearHigh: number;
}

export interface PrioritiesTrace {
  pay: number;
  /** The workplace contribution as a share of pay, for the match. */
  yourRate: number;
  matchUpTo: number;
  matchRatio: number;
  match: MatchTrace;
  debt: DebtTrace;
  emergency: EmergencyTrace;
  saving: SavingTrace;
  levers: LeverTrace[];
  /** The first lever not done, or null when all four are. */
  first: LeverId | null;
  chores: ChoreTrace[];
}

/** Employer contribution as a share of pay. */
export function matchedRate(yourRate: number, matchUpTo: number, matchRatio: number): number {
  return Math.min(Math.max(0, yourRate), Math.max(0, matchUpTo)) * Math.max(0, matchRatio);
}

export function matchTrace(pay: number, yourRate: number, matchUpTo: number, matchRatio: number): MatchTrace {
  const matched = matchedRate(yourRate, matchUpTo, matchRatio);
  const full = Math.max(0, matchUpTo) * Math.max(0, matchRatio);
  const missedRate = Math.max(0, full - matched);
  return { fullPerMonth: (Math.max(0, matchUpTo) * pay) / 12, matchedRate: matched, missedRate, missedPerYear: missedRate * pay };
}

export function debtTrace(balance: number, rate: number): DebtTrace {
  const b = Math.max(0, balance);
  return { balance: b, rate, interestPerYear: b * rate };
}

export function emergencyTrace(mustPayMonthly: number, have: number, months: number): EmergencyTrace {
  const target = Math.max(0, mustPayMonthly) * Math.max(0, months);
  const h = Math.max(0, have);
  return { months, target, have: h, short: Math.max(0, target - h) };
}

/** Fidelity's rate for the age: the first row under 25, the last row at or under the age up to 35, null past its table. */
export function guideRate(age: number): number | null {
  const rows = FIDELITY_SAVINGS_GUIDE;
  if (rows.length === 0 || age > rows[rows.length - 1].fromAge) return null;
  let found = rows[0].rate;
  for (const row of rows) if (age >= row.fromAge) found = row.rate;
  return found;
}

function runAt(base: RetirementInputs, pay: number, totalRate: number) {
  const inputs: RetirementInputs = { ...base, monthlySavings: (pay * totalRate) / 12, yearStartSavings: 0 };
  return calculateRetirementAnalysis(inputs).trace.monteCarlo;
}

/**
 * The retirement lever: the chance at today's total rate, then the lowest
 * rate in SEARCH_STEP steps that reaches onTrackAt (bisection over the steps;
 * the seeded runs make the chance rise with the rate).
 */
export function savingTrace(inputs: PrioritiesInputs, matchPerYear: number): SavingTrace {
  const { pay, retirement, onTrackAt } = inputs;
  const yourPerYear = Math.max(0, inputs.yourPerYear);
  const otherPerYear = Math.max(0, inputs.otherPerYear);
  const totalRate = pay > 0 ? (yourPerYear + matchPerYear + otherPerYear) / pay : 0;
  const now = runAt(retirement, pay, totalRate);
  const base = {
    yourPerYear,
    matchPerYear,
    otherPerYear,
    totalRate,
    totalPerYear: totalRate * pay,
    successes: now.successes,
    runs: now.runs,
    chance: now.successProbability,
    lifeExpectancy: retirement.lifeExpectancy,
    retirementAge: retirement.retirementAge,
    onTrackAt,
    guideRate: guideRate(retirement.startingAge),
  };
  if (now.successProbability >= onTrackAt) {
    return { ...base, neededRate: null, neededChance: null, extraPerYear: null, outOfReach: false };
  }
  const steps = (rate: number) => Math.round(rate / SEARCH_STEP);
  let lo = steps(totalRate);
  let hi = steps(MAX_SEARCH_RATE);
  const top = runAt(retirement, pay, hi * SEARCH_STEP);
  if (hi <= lo || top.successProbability < onTrackAt) {
    return { ...base, neededRate: null, neededChance: null, extraPerYear: null, outOfReach: true };
  }
  let best = top;
  while (hi - lo > 1) {
    const mid = Math.floor((lo + hi) / 2);
    const run = runAt(retirement, pay, mid * SEARCH_STEP);
    if (run.successProbability >= onTrackAt) {
      hi = mid;
      best = run;
    } else {
      lo = mid;
    }
  }
  const neededRate = hi * SEARCH_STEP;
  return {
    ...base,
    neededRate,
    neededChance: best.successProbability,
    extraPerYear: Math.max(0, neededRate - totalRate) * pay,
    outOfReach: false,
  };
}

export function choreTraces(balance: number): ChoreTrace[] {
  const b = Math.max(0, balance);
  const chore = (id: ChoreId, rateLow: number, rateHigh: number): ChoreTrace => ({
    id,
    balance: b,
    rateLow,
    rateHigh,
    perYearLow: b * rateLow,
    perYearHigh: b * rateHigh,
  });
  return [
    chore('fees', LOW_COST_FUNDS_VALUE, LOW_COST_FUNDS_VALUE),
    chore('rebalancing', 0, REBALANCING_VALUE_MAX),
    chore('placement', 0, ASSET_LOCATION_VALUE_MAX),
  ];
}

export function calculatePriorities(inputs: PrioritiesInputs): PrioritiesTrace {
  const { pay, matchUpTo, matchRatio } = inputs;
  const yourRate = pay > 0 ? Math.max(0, inputs.yourPerYear) / pay : 0;
  const match = matchTrace(pay, yourRate, matchUpTo, matchRatio);
  const debt = debtTrace(inputs.highInterestDebt, inputs.debtRate);
  const emergency = emergencyTrace(inputs.mustPayMonthly, inputs.emergencyFund, inputs.emergencyMonths);
  const saving = savingTrace(inputs, match.matchedRate * pay);

  const open: Record<LeverId, boolean> = {
    match: match.missedRate > 0,
    debt: debt.balance > 0,
    emergency: emergency.short > 0,
    saving: saving.chance < inputs.onTrackAt,
  };
  const perYear: Record<LeverId, number | null> = {
    match: match.missedPerYear,
    debt: debt.interestPerYear,
    emergency: null,
    saving: saving.extraPerYear,
  };
  const order: LeverId[] = ['match', 'debt', 'emergency', 'saving'];
  const first = order.find((id) => open[id]) ?? null;
  const levers = order.map((id) => ({
    id,
    state: (!open[id] ? 'done' : id === first ? 'now' : 'next') as LeverState,
    perYear: perYear[id],
  }));

  return {
    pay,
    yourRate,
    matchUpTo,
    matchRatio,
    match,
    debt,
    emergency,
    saving,
    levers,
    first,
    chores: choreTraces(inputs.saved),
  };
}
