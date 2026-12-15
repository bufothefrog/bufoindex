/**
 * The retirement page's figures and math lines, read from the engine's own
 * trace (RetirementTrace in lib/calculations/retirementTrace.ts). Pure: it
 * recomputes no figure the engine produced; it converts the trace's raw
 * floats to the active dollar mode (lib/utils/displayDollars.ts, display
 * only), rounds them through lib/format.ts and lays them out as the lines
 * MathPanel and InfoPeek print. Every string is plain ASCII.
 *
 * Labels carry dollar signs ("$1,025,000"); math lines print bare grouped
 * numbers ("41,000 x 1.03^35 = 115,368") in the engine's own nominal dollars,
 * followed by the conversion to today's dollars when that mode is on.
 */

import type { MathLine } from '@/components/flow';
import type {
  RetirementTrace,
  RetirementTraceMonteCarlo,
  RetirementTraceProjection,
  RetirementTraceRow,
  RetirementTraceScenario,
} from '@/lib/calculations/retirementTrace';
import { formatCount, formatCurrency, formatPercent } from '@/lib/format';
import { displayDollars, displayRealDollars, type DollarDisplayMode } from '@/lib/utils/displayDollars';

/** One line of shown math (components/flow MathLines). */
export type TraceLine = MathLine;

// ---------------------------------------------------------------------------
// Number formats
// ---------------------------------------------------------------------------

/** A label or a row figure: whole dollars ("$1,067,164"). */
export function dollars(amount: number): string {
  return formatCurrency(amount);
}

/** A figure inside math: grouped whole numbers, no dollar sign ("115,368"). */
export function num(amount: number): string {
  return formatCount(amount, { maxDigits: 0 });
}

/** A rate in a label: 0 to 1 decimals ("3.8%", "99.8%"). */
export function rate(fraction: number): string {
  return formatPercent(fraction);
}

/** A rate inside math, at most two decimals ("3.84%", "6.68%"). */
export function mathRate(fraction: number): string {
  return `${formatCount(fraction * 100, { maxDigits: 2 })}%`;
}

/** "1.03^35": a yearly rate compounded over n years. */
export function growth(yearlyRate: number, years: number): string {
  return `${formatCount(1 + yearlyRate, { maxDigits: 4 })}^${years}`;
}

function years(n: number): string {
  return `${n} ${n === 1 ? 'year' : 'years'}`;
}

/** A nominal figure dated `yearsFromNow`, in the active mode. */
function shown(trace: RetirementTrace, nominal: number, mode: DollarDisplayMode, yearsFromNow: number): number {
  return displayDollars(nominal, mode, trace.inflationRate, yearsFromNow);
}

/** A today's-dollars figure spent `yearsFromNow`, in the active mode. */
function shownReal(trace: RetirementTrace, real: number, mode: DollarDisplayMode, yearsFromNow: number): number {
  return displayRealDollars(real, mode, trace.inflationRate, yearsFromNow);
}

/** "2,884,209 / 1.03^35 = 1,025,000 today": a nominal figure deflated, for today's mode. */
function todayLine(trace: RetirementTrace, nominal: number, yearsFromNow: number, after: string): TraceLine {
  return {
    expression: `${num(nominal)} / ${growth(trace.inflationRate, yearsFromNow)}`,
    result: num(shown(trace, nominal, 'today', yearsFromNow)),
    after,
  };
}

function rowAt(trace: RetirementTrace, age: number): RetirementTraceRow | undefined {
  return trace.rows[age - trace.startingAge];
}

// ---------------------------------------------------------------------------
// Titles
// ---------------------------------------------------------------------------

export interface RetirementTitles {
  /** "Can I retire at 65?" */
  page: string;
  /** Step 4: "At 65". */
  atRetirement: string;
  /** Step 5: "Does it last to 90?" */
  result: string;
}

export function titles(trace: RetirementTrace): RetirementTitles {
  return {
    page: `Can I retire at ${trace.retirementAge}?`,
    atRetirement: `At ${trace.retirementAge}`,
    result: `Does it last to ${trace.lifeExpectancy}?`,
  };
}

// ---------------------------------------------------------------------------
// Step 1: Today
// ---------------------------------------------------------------------------

/** The wire under step 1: "$25,000 + $1,220 a month". */
export function todayLabel(trace: RetirementTrace): string {
  return `${dollars(trace.startingBalance)} + ${dollars(trace.monthlySavings)} a month`;
}

/** The wire under About you: "$1,540 a month". */
export function monthlyLabel(trace: RetirementTrace): string {
  return `${dollars(trace.monthlySavings)} a month`;
}

/** A saving: dollars a month and its split into a monthly and a yearly part. */
interface Saving {
  monthlySavings: number;
  schedule: { monthly: number; yearStart: number };
}

function savingLines(saving: Saving): TraceLine[] {
  const yearly = saving.schedule.yearStart + 12 * saving.schedule.monthly;
  const lines: TraceLine[] = [
    { expression: `${num(saving.monthlySavings)} x 12`, result: num(yearly), after: 'saved a year' },
  ];
  if (saving.schedule.yearStart > 0) {
    lines.push(
      `of which ${num(saving.schedule.yearStart)} at the start of each year, ${num(saving.schedule.monthly)} at the end of each month`
    );
  }
  return lines;
}

/** The saving a year, and its split when part of it lands at the start of each year. */
export function todayLines(trace: RetirementTrace): TraceLine[] {
  return savingLines(trace);
}

// ---------------------------------------------------------------------------
// Step 2: Retirement
// ---------------------------------------------------------------------------

/** The wire under step 2: "35 years saving, 25 years spending". */
export function yearsLabel(trace: RetirementTrace): string {
  return `${years(trace.yearsSaving)} saving, ${years(trace.yearsSpending)} spending`;
}

function inflatedIncomeLine(trace: RetirementTrace): TraceLine {
  return {
    expression: `${num(trace.targetIncome)} x ${growth(trace.inflationRate, trace.yearsSaving)}`,
    result: num(trace.inflatedTargetIncome),
    after: `a year at ${trace.retirementAge}`,
  };
}

/** The two spans and the target income inflated to the retirement year. */
export function retirementLines(trace: RetirementTrace): TraceLine[] {
  return [
    { expression: `${trace.retirementAge} - ${trace.startingAge}`, result: years(trace.yearsSaving), after: 'saving' },
    { expression: `${trace.lifeExpectancy} - ${trace.retirementAge}`, result: years(trace.yearsSpending), after: 'spending' },
    inflatedIncomeLine(trace),
  ];
}

// ---------------------------------------------------------------------------
// Step 3: Other income
// ---------------------------------------------------------------------------

export interface SocialSecurityChip {
  age: number;
  /** "62: $28,251": the yearly benefit claimed at that age, today's dollars. */
  label: string;
  /** The age the plan claims at. */
  selected: boolean;
}

/** One chip per offered claiming age. */
export function socialSecurityChips(trace: RetirementTrace): SocialSecurityChip[] {
  return trace.socialSecurity.choices.map((choice) => ({
    age: choice.age,
    label: `${choice.age}: ${dollars(choice.yearlyBenefit)}`,
    selected: choice.age === trace.socialSecurity.claimingAge,
  }));
}

/** The Social Security row's note: "$40,359 a year from 67" (today's dollars, as claimed). */
export function socialSecurityLabel(trace: RetirementTrace): string {
  const ss = trace.socialSecurity;
  return `${dollars(ss.adjustedBenefit)} a year from ${ss.claimingAge}`;
}

/** The healthcare row's note: "estimated from age", or the visitor's own figure ("$9,000 a year"). */
export function healthcareLabel(trace: RetirementTrace): string {
  const h = trace.healthcare;
  return h.source === 'model' ? 'estimated from age' : `${dollars(h.baseCost)} a year`;
}

/** The claiming-age adjustment at each age, then the healthcare cost of the first spending year. */
export function otherIncomeLines(trace: RetirementTrace): TraceLine[] {
  const ss = trace.socialSecurity;
  const lines: TraceLine[] = [{ heading: 'Social Security, a year in today\'s dollars' }];
  for (const choice of ss.choices) {
    lines.push({
      expression: `${num(ss.baseBenefit)} x ${mathRate(choice.factor)}`,
      result: num(choice.yearlyBenefit),
      after: `claimed at ${choice.age}${choice.age === ss.claimingAge ? ' (this plan)' : ''}`,
    });
  }
  if (!ss.choices.some((choice) => choice.age === ss.claimingAge)) {
    lines.push({
      expression: `${num(ss.baseBenefit)} x ${mathRate(ss.factor)}`,
      result: num(ss.adjustedBenefit),
      after: `claimed at ${ss.claimingAge} (this plan)`,
    });
  }
  lines.push(`it grows with inflation and offsets withdrawals from age ${ss.claimingAge}`);

  const h = trace.healthcare;
  lines.push({ heading: h.source === 'model' ? 'Healthcare, estimated from age' : 'Healthcare, your own figure' });
  const first = trace.rows.find((row) => row.phase === 'spending');
  if (first?.withdrawal) {
    const startAge = first.age - 1;
    const ageFactor =
      startAge > h.ageStepFrom ? ` x (1 + ${startAge - h.ageStepFrom} x ${mathRate(h.ageStep)})` : '';
    lines.push({
      expression: `${num(h.baseCost)} x ${formatCount(h.multiplier, { maxDigits: 2 })} x ${growth(h.inflationRate, first.yearsFromNow - 1)}${ageFactor}`,
      result: num(first.withdrawal.healthcare),
      after: `in the year from ${startAge}`,
    });
  }
  lines.push(`then ${mathRate(h.inflationRate)} a year, plus ${mathRate(h.ageStep)} of the base for each year of age past ${h.ageStepFrom}`);
  return lines;
}

// ---------------------------------------------------------------------------
// Step 4: At the retirement age
// ---------------------------------------------------------------------------

export interface BalanceBar {
  label: 'Need' | 'Have';
  /** "$1,025,000" in the active mode. */
  value: string;
  /** This balance over the larger of the two, 0..1. */
  fraction: number;
}

/** Need (the required balance) and Have (the projected balance) at the retirement age. */
export function needHaveBars(trace: RetirementTrace, mode: DollarDisplayMode): BalanceBar[] {
  const n = trace.yearsSaving;
  const top = Math.max(trace.requiredBalance, trace.projectedBalance);
  // One factor converts both, so the shares do not depend on the mode.
  const share = (v: number) => (top > 0 ? Math.max(0, v) / top : 0);
  return [
    { label: 'Need', value: dollars(shown(trace, trace.requiredBalance, mode, n)), fraction: share(trace.requiredBalance) },
    { label: 'Have', value: dollars(shown(trace, trace.projectedBalance, mode, n)), fraction: share(trace.projectedBalance) },
  ];
}

/** The wire under step 4: "$42,164 over" or "$310,000 short". */
export function gapLabel(trace: RetirementTrace, mode: DollarDisplayMode): string {
  const gap = shown(trace, trace.balanceGap, mode, trace.yearsSaving);
  return `${dollars(Math.abs(gap))} ${gap < 0 ? 'short' : 'over'}`;
}

/** The step 4 header: "draws 3.8% a year" (nothing to draw from on a $0 balance). */
export function drawRateText(trace: RetirementTrace): string {
  if (trace.initialWithdrawal.denominator <= 0) return 'nothing to draw from';
  return `draws ${rate(trace.initialWithdrawal.rate)} a year`;
}

/** The draw rate's peek: the first year's income over the balance. */
export function drawRateLines(trace: RetirementTrace): TraceLine[] {
  const w = trace.initialWithdrawal;
  const lines: TraceLine[] = [inflatedIncomeLine(trace)];
  if (w.denominator <= 0) {
    lines.push(`no balance at ${trace.retirementAge} to draw it from`);
    return lines;
  }
  lines.push({
    expression: `${num(w.numerator)} / ${num(w.denominator)}`,
    result: mathRate(w.rate),
    after: 'of the balance in the first year',
  });
  return lines;
}

function projectionLines(trace: RetirementTrace, run: Saving & { projection: RetirementTraceProjection } = trace): TraceLine[] {
  const p = run.projection;
  const saving = run.schedule.yearStart > 0
    ? `${num(run.schedule.monthly)} a month and ${num(run.schedule.yearStart)} each year start`
    : `${num(run.monthlySavings)} a month`;
  if (p.kind === 'custom') {
    return [
      {
        expression: `${num(trace.startingBalance)} x ${growth(p.accumulationReturn, trace.yearsSaving)}`,
        result: num(p.startingBalanceGrowth),
        after: 'from today\'s balance',
      },
      {
        expression: `${saving} for ${years(trace.yearsSaving)} at ${mathRate(p.accumulationReturn)}`,
        result: num(p.contributionGrowth),
        after: 'from saving',
      },
      {
        expression: `${num(p.startingBalanceGrowth)} + ${num(p.contributionGrowth)}`,
        result: num(p.projectedBalance),
        after: 'have',
      },
    ];
  }
  return [
    `each year grows at the target-date fund's return for that age, ${mathRate(p.firstReturn)} at ${trace.startingAge} to ${mathRate(p.lastReturn)} at ${trace.retirementAge - 1}`,
    {
      expression: `${num(trace.startingBalance)} + ${saving} for ${years(trace.yearsSaving)}`,
      result: num(p.projectedBalance),
      after: 'have',
    },
  ];
}

/** Need, have and the gap, in nominal dollars of the retirement year, then today's when shown. */
export function atRetirementLines(trace: RetirementTrace, mode: DollarDisplayMode): TraceLine[] {
  const n = trace.yearsSaving;
  const gap = trace.balanceGap;
  const short = gap < 0;
  const lines: TraceLine[] = [
    { heading: `Need at ${trace.retirementAge}` },
    inflatedIncomeLine(trace),
    {
      expression: `${num(trace.inflatedTargetIncome)} / ${mathRate(trace.withdrawalRate)}`,
      result: num(trace.requiredBalance),
      after: 'need',
    },
    { heading: `Have at ${trace.retirementAge}` },
    ...projectionLines(trace),
    { heading: short ? 'Short' : 'Over' },
    short
      ? { expression: `${num(trace.requiredBalance)} - ${num(trace.projectedBalance)}`, result: num(-gap), tone: 'warning', after: 'short' }
      : { expression: `${num(trace.projectedBalance)} - ${num(trace.requiredBalance)}`, result: num(gap), after: 'over' },
  ];
  if (mode === 'today' && n > 0) {
    lines.push(
      { heading: `In today's dollars, at ${mathRate(trace.inflationRate)} inflation a year` },
      todayLine(trace, trace.requiredBalance, n, 'need'),
      todayLine(trace, trace.projectedBalance, n, 'have'),
      todayLine(trace, short ? -gap : gap, n, short ? 'short' : 'over')
    );
  }
  return lines;
}

// ---------------------------------------------------------------------------
// Step 5: Does it last?
// ---------------------------------------------------------------------------

export interface ResultHeadline {
  /** "998 of 1,000". */
  count: string;
  /** "runs still have money at 90". */
  caption: string;
  /** "99.8%". */
  percent: string;
}

export function resultHeadline(trace: RetirementTrace, mc: RetirementTraceMonteCarlo = trace.monteCarlo): ResultHeadline {
  return {
    count: `${formatCount(mc.successes)} of ${formatCount(mc.runs)}`,
    caption: `runs still have money at ${trace.lifeExpectancy}`,
    percent: rate(mc.successProbability),
  };
}

/** The wire under step 5: "$3,188 a month for 25 years" (after tax). */
export function planWireLabel(trace: RetirementTrace, mode: DollarDisplayMode): string {
  const monthly = shownReal(trace, trace.afterTax.monthly, mode, trace.yearsSaving);
  return `${dollars(monthly)} a month for ${years(trace.yearsSpending)}`;
}

function capitalize(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1);
}

/**
 * What a scenario changes, as a short label: "Retire at 58, save $500 more",
 * "Spend $2,888 a month" (after tax, in the active mode, spent from the
 * scenario's retirement age).
 */
export function scenarioLabel(trace: RetirementTrace, scenario: RetirementTraceScenario, mode: DollarDisplayMode): string {
  const parts: string[] = [];
  const ageClause = `retire at ${scenario.retirementAge}`;
  if (scenario.changes.includes('retirementAge')) parts.push(ageClause);
  if (scenario.changes.includes('monthlySavings')) {
    const delta = scenario.monthlySavings - trace.monthlySavings;
    parts.push(`save ${dollars(Math.abs(delta))} ${delta < 0 ? 'less' : 'more'}`);
  }
  if (scenario.changes.includes('targetIncome')) {
    const monthly = shownReal(trace, scenario.afterTax.monthly, mode, scenario.requiredAtAge - trace.startingAge);
    parts.push(`spend ${dollars(monthly)} a month`);
  }
  if (parts.length === 0) parts.push(ageClause);
  return capitalize(parts.join(', '));
}

/** A scenario's peek: its own need, have, monthly after-tax withdrawal, years of income and runs. */
export function scenarioLines(trace: RetirementTrace, scenario: RetirementTraceScenario, mode: DollarDisplayMode): TraceLine[] {
  const needYears = scenario.requiredAtAge - trace.startingAge;
  const haveYears = scenario.projectedAtAge - trace.startingAge;
  const monthly = shownReal(trace, scenario.afterTax.monthly, mode, needYears);
  const mc = scenario.monteCarlo;
  return [
    { expression: `need at ${scenario.requiredAtAge}`, result: dollars(shown(trace, scenario.requiredBalance, mode, needYears)), equals: false },
    { expression: `have at ${scenario.projectedAtAge}`, result: dollars(shown(trace, scenario.projectedBalance, mode, haveYears)), equals: false },
    { expression: 'after tax', result: dollars(monthly), equals: false, after: 'a month' },
    { expression: 'income for', result: years(scenario.yearsOfIncome), equals: false },
    {
      expression: `${formatCount(mc.successes)} / ${formatCount(mc.runs)} runs`,
      result: rate(mc.successProbability),
    },
  ];
}

export interface ScenarioRow {
  id: string;
  /** "Retire at 58, save $500 more". */
  label: string;
  /** "88.3%". */
  percent: string;
  /** The "i" peek. */
  lines: TraceLine[];
}

/** One "What if" row per alternative the engine generated (the plan itself is left out). */
export function scenarioRows(trace: RetirementTrace, mode: DollarDisplayMode): ScenarioRow[] {
  return trace.scenarios
    .filter((scenario) => scenario.kind !== 'plan')
    .map((scenario) => ({
      id: scenario.id,
      label: scenarioLabel(trace, scenario, mode),
      percent: rate(scenario.monteCarlo.successProbability),
      lines: scenarioLines(trace, scenario, mode),
    }));
}

// ---------------------------------------------------------------------------
// Save more or less
// ---------------------------------------------------------------------------

export interface SaveMoreOption {
  /** Dollars a month added to the plan's saving; 0 is the plan itself. */
  delta: number;
  /** The chip: "+$500: 98.3%", "-$1,000: 0.1%"; "" for the plan. */
  chip: string;
  /** The monthly saving it runs on, for the Each month row. */
  monthly: number;
  bars: BalanceBar[];
  headline: ResultHeadline;
  /** Its saving a year, its balance at the retirement age, and its runs. */
  lines: TraceLine[];
}

function signedDollars(delta: number): string {
  return `${delta < 0 ? '-' : '+'}${dollars(Math.abs(delta))}`;
}

/**
 * The plan first (delta 0), then one option per rerun the engine made with
 * a different monthly saving; the need is the plan's in every one.
 */
export function saveMoreOptions(trace: RetirementTrace, mode: DollarDisplayMode): SaveMoreOption[] {
  const plan = {
    delta: 0,
    monthlySavings: trace.monthlySavings,
    schedule: trace.schedule,
    projection: trace.projection,
    projectedBalance: trace.projectedBalance,
    balanceGap: trace.balanceGap,
    monteCarlo: trace.monteCarlo,
  };
  return [plan, ...trace.saveMore].map((run) => {
    const mc = run.monteCarlo;
    const have = projectionLines(trace, run);
    return {
      delta: run.delta,
      chip: run.delta === 0 ? '' : `${signedDollars(run.delta)}: ${rate(mc.successProbability)}`,
      monthly: run.monthlySavings,
      bars: needHaveBars({ ...trace, projectedBalance: run.projectedBalance }, mode),
      headline: resultHeadline(trace, mc),
      lines: [
        ...savingLines(run),
        { heading: `Have at ${trace.retirementAge}` },
        ...have,
        { expression: `${formatCount(mc.successes)} / ${formatCount(mc.runs)}`, result: mathRate(mc.successProbability) },
      ],
    };
  });
}

/** The plan's after-tax monthly withdrawal, in today's dollars, then in the retirement year's when shown. */
function afterTaxLines(trace: RetirementTrace, mode: DollarDisplayMode): TraceLine[] {
  const t = trace.afterTax;
  const lines: TraceLine[] = [
    {
      expression: `${num(t.annual)} / 12 x (1 - ${mathRate(t.taxRate)})`,
      result: num(t.monthly),
      after: 'a month after tax, today\'s dollars',
    },
    t.taxRateSource === 'entered'
      ? 'the tax rate is the one entered'
      : 'the tax rate is the 2026 federal tax on that income, over the income',
  ];
  if (mode === 'nominal' && trace.yearsSaving > 0) {
    lines.push({
      expression: `${num(t.monthly)} x ${growth(trace.inflationRate, trace.yearsSaving)}`,
      result: num(shownReal(trace, t.monthly, mode, trace.yearsSaving)),
      after: `a month at ${trace.retirementAge}`,
    });
  }
  return lines;
}

/** The success count, how a run works, and the after-tax monthly withdrawal. */
export function resultLines(trace: RetirementTrace, mode: DollarDisplayMode): TraceLine[] {
  const mc = trace.monteCarlo;
  const lines: TraceLine[] = [
    { expression: `${formatCount(mc.successes)} / ${formatCount(mc.runs)}`, result: mathRate(mc.successProbability) },
  ];
  const first = mc.years[0];
  const last = mc.years[mc.years.length - 1];
  if (first && last) {
    const spread =
      first.meanReturn === last.meanReturn && first.volatility === last.volatility
        ? `mean ${mathRate(first.meanReturn)}, spread ${mathRate(first.volatility)}`
        : `mean ${mathRate(first.meanReturn)} to ${mathRate(last.meanReturn)}, spread ${mathRate(first.volatility)} to ${mathRate(last.volatility)}`;
    lines.push(
      `each run starts at ${trace.retirementAge} with ${num(trace.projectedBalance)}`,
      `and draws a return for each year to ${trace.lifeExpectancy} (${spread}),`,
      'then takes that year\'s withdrawal; a run counts if the balance never reaches 0'
    );
  } else {
    lines.push('no spending years, so every run counts');
  }
  return [...lines, ...afterTaxLines(trace, mode)];
}

/** The result as plain text, for Copy. */
export function resultText(trace: RetirementTrace, mode: DollarDisplayMode): string {
  const head = resultHeadline(trace);
  const rows = scenarioRows(trace, mode).map((row) => `${row.label}: ${row.percent}`);
  return [
    `${titles(trace).result} ${head.count} ${head.caption} (${head.percent})`,
    planWireLabel(trace, mode),
    ...(rows.length > 0 ? ['What if:', ...rows] : []),
  ].join('\n');
}

// ---------------------------------------------------------------------------
// Step 6: Year by year
// ---------------------------------------------------------------------------

export interface ChartPoint {
  age: number;
  /** The end-of-year balance in the active mode. */
  balance: number;
}

/** The balance at every age, in the active mode. */
export function chartPoints(trace: RetirementTrace, mode: DollarDisplayMode): ChartPoint[] {
  return trace.rows.map((row) => ({ age: row.age, balance: shown(trace, row.balance, mode, row.yearsFromNow) }));
}

export interface KeyPoint {
  id: 'retirement' | 'social-security' | 'end' | 'depleted';
  age: number;
  /** The balance at that age in the active mode, for the marker. */
  balance: number;
  /** "65: stop saving, $1,067,164". */
  label: string;
}

/**
 * The named points under the chart, by age: retirement, Social Security, and
 * the end or the age the money runs out.
 */
export function keyPoints(trace: RetirementTrace, mode: DollarDisplayMode): KeyPoint[] {
  const k = trace.keyPoints;
  const at = (age: number) => {
    const row = rowAt(trace, age);
    return row ? shown(trace, row.balance, mode, row.yearsFromNow) : 0;
  };
  const retirement = at(k.retirement.age);
  const points: KeyPoint[] = [
    { id: 'retirement', age: k.retirement.age, balance: retirement, label: `${k.retirement.age}: stop saving, ${dollars(retirement)}` },
  ];
  if (k.socialSecurityStartAge !== null) {
    const age = k.socialSecurityStartAge;
    points.push({ id: 'social-security', age, balance: at(age), label: `${age}: Social Security starts` });
  }
  if (k.depletionAge !== null) {
    points.push({ id: 'depleted', age: k.depletionAge, balance: 0, label: `${k.depletionAge}: money runs out` });
  } else if (k.end.age !== k.retirement.age) {
    const end = at(k.end.age);
    points.push({ id: 'end', age: k.end.age, balance: end, label: `${k.end.age}: ${dollars(end)} left` });
  }
  return points.sort((a, b) => a.age - b.age);
}

/**
 * The chart's accessible name: the balance at the start, then each key
 * point ("Balance by age in today's dollars: $25,000 at 30; 65: stop saving,
 * $1,067,164; ...").
 */
export function chartLabel(trace: RetirementTrace, mode: DollarDisplayMode): string {
  const start = trace.rows[0];
  const opening = start ? `${dollars(shown(trace, start.balance, mode, 0))} at ${start.age}` : '';
  const dollarsName = mode === 'today' ? "today's dollars" : 'future dollars';
  return `Balance by age in ${dollarsName}: ${[opening, ...keyPoints(trace, mode).map((p) => p.label)].filter(Boolean).join('; ')}`;
}

export interface YearRow {
  age: number;
  phase: RetirementTraceRow['phase'];
  /** "9.4%", or "" on the start row. */
  returnUsed: string;
  /** Saving years: "$14,640"; else "". */
  saved: string;
  /** Spending years: the three parts and the net; else "". */
  incomeNeed: string;
  healthcare: string;
  socialSecurity: string;
  withdrawal: string;
  /** End-of-year balance. */
  balance: string;
}

/**
 * Every year as a table row in the active mode. A balance is dated to the
 * end of its year; the year's saving and withdrawal to its start.
 */
export function yearRows(trace: RetirementTrace, mode: DollarDisplayMode): YearRow[] {
  return trace.rows.map((row) => {
    const start = Math.max(0, row.yearsFromNow - 1);
    const money = (nominal: number) => dollars(shown(trace, nominal, mode, start));
    const w = row.withdrawal;
    return {
      age: row.age,
      phase: row.phase,
      returnUsed: row.returnUsed === null ? '' : mathRate(row.returnUsed),
      saved: row.contribution === null ? '' : money(row.contribution),
      incomeNeed: w ? money(w.incomeNeed) : '',
      healthcare: w ? money(w.healthcare) : '',
      socialSecurity: w ? money(w.socialSecurity) : '',
      withdrawal: w ? money(w.net) : '',
      balance: dollars(shown(trace, row.balance, mode, row.yearsFromNow)),
    };
  });
}

function spendingYearLines(trace: RetirementTrace, row: RetirementTraceRow): TraceLine[] {
  const w = row.withdrawal;
  const before = trace.rows[row.age - trace.startingAge - 1];
  if (!w || !before || row.returnUsed === null) return [];
  const withdrawal: TraceLine = {
    expression: `${num(w.incomeNeed)} need + ${num(w.healthcare)} healthcare - ${num(w.socialSecurity)} Social Security`,
    result: num(w.net),
    after: 'withdrawal',
  };
  const grown = `${num(before.balance)} x ${formatCount(1 + row.returnUsed, { maxDigits: 4 })} - ${num(w.net)}`;
  return [
    withdrawal,
    {
      expression: row.balance <= 0 ? `max(0, ${grown})` : grown,
      result: num(row.balance),
      after: 'balance',
      tone: row.balance <= 0 ? 'warning' : 'default',
    },
  ];
}

/**
 * Representative years for Show math, in nominal dollars of each year: the
 * first saving year, the first spending year, the year Social Security
 * starts, and the last year (or the year the money runs out).
 */
export function yearLines(trace: RetirementTrace, mode: DollarDisplayMode): TraceLine[] {
  const picks: { age: number; title: string }[] = [];
  const add = (age: number | null, title: string) => {
    if (age === null || picks.some((pick) => pick.age === age) || !rowAt(trace, age)) return;
    picks.push({ age, title });
  };
  add(trace.startingAge + 1, 'first year saving');
  add(trace.yearsSpending > 0 ? trace.retirementAge + 1 : null, 'first year spending');
  const ss = trace.keyPoints.socialSecurityStartAge;
  add(ss === null ? null : ss + 1, 'first year with Social Security');
  if (trace.keyPoints.depletionAge !== null) add(trace.keyPoints.depletionAge, 'the money runs out');
  else add(trace.lifeExpectancy, 'last year');

  const lines: TraceLine[] = ['nominal dollars of each year; growth first, then the withdrawal'];
  for (const pick of picks.sort((a, b) => a.age - b.age)) {
    const row = rowAt(trace, pick.age);
    const before = rowAt(trace, pick.age - 1);
    if (!row || !before || row.returnUsed === null) continue;
    lines.push({ heading: `${pick.age - 1} to ${pick.age}, ${pick.title}, ${mathRate(row.returnUsed)} return` });
    if (row.phase === 'saving') {
      lines.push({
        expression: `${num(before.balance)} + ${num(row.contribution ?? 0)} saved, grown monthly`,
        result: num(row.balance),
        after: 'balance',
      });
    } else {
      lines.push(...spendingYearLines(trace, row));
    }
    if (mode === 'today' && row.yearsFromNow > 0) {
      lines.push(todayLine(trace, row.balance, row.yearsFromNow, 'today'));
    }
  }
  return lines;
}
