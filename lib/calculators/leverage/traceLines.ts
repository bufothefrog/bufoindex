/**
 * The leverage page's figures and math lines, read from the engine's own
 * trace (LeverageTrace in lib/calculations/leverageTrace.ts). Pure: it
 * recomputes no figure the engine produced; it converts the trace's nominal
 * balances to the active dollar mode (leverageDisplayDollars, the fixed
 * DISPLAY_INFLATION_ASSUMPTION over the horizon, display only), rounds them
 * through lib/format.ts and lays them out as the lines MathPanel and InfoPeek
 * print. Money paid in is printed as entered. Every string is plain ASCII.
 *
 * Labels carry dollar signs ("$776,692"); math lines print bare grouped
 * numbers ("922,371 - 776,692 = 145,679") in the active mode, the same
 * figures the rows show. "Typical" is the median across the paths
 * ("markets" on the page).
 */

import type { MathLine } from '@/components/flow';
import type { PathStats } from '@/lib/calculations/leverageComparison';
import type { LeverageTrace, LeverageTraceGap, LeverageTracePoint } from '@/lib/calculations/leverageTrace';
import {
  DEFAULT_LEVERAGE_PATHS,
  DEFAULT_LEVERAGE_SEED,
  INDEX_FUND_EXPENSE_RATIO,
  PROSHARES_SSO_EXPENSE_RATIO,
  SHORT_RATE_ASSUMPTION,
  SP500_LONG_RUN_NOMINAL_RETURN,
  SP500_LONG_RUN_VOLATILITY,
  SWAP_FINANCING_SPREAD,
  DEFAULT_FINANCING_RATE,
} from '@/lib/constants/leverage';
import { formatCount, formatCurrency, formatPercent } from '@/lib/format';
import { DISPLAY_INFLATION_ASSUMPTION, type DollarDisplayMode } from '@/lib/utils/displayDollars';
import { leverageDisplayDollars } from './headline';

/** One line of shown math (components/flow MathLines). */
export type TraceLine = MathLine;

/** A sentence in words; it wraps in the panel where equations stay on one line. */
function note(text: string): TraceLine {
  return { note: text };
}

/** A line with an expression and a result. */
type ResultLine = Extract<TraceLine, { expression: string }>;

// ---------------------------------------------------------------------------
// Number formats
// ---------------------------------------------------------------------------

/** A label or a row figure: whole dollars ("$776,692"). */
export function dollars(amount: number): string {
  return formatCurrency(amount);
}

/** A figure inside math: grouped whole numbers, no dollar sign ("145,679"). */
export function num(amount: number): string {
  return formatCount(amount, { maxDigits: 0 });
}

/** A share or a fall, whole percent ("40%", "74%"). */
export function wholePercent(fraction: number): string {
  return formatPercent(fraction, { digits: 0 });
}

/** A yearly cost, two decimals ("2.56%", "4.50%"). */
export function costRate(fraction: number): string {
  return formatPercent(fraction, { digits: 2 });
}

/** A rate inside math, at most two decimals ("40.4%", "38.67%"). */
export function mathRate(fraction: number): string {
  return `${formatCount(fraction * 100, { maxDigits: 2 })}%`;
}

/** A monthly term, at most four decimals ("0.6876%", "4.6188%"). */
export function monthlyRate(fraction: number): string {
  return `${formatCount(fraction * 100, { maxDigits: 4 })}%`;
}

/** A plain decimal input inside math ("0.16", "2", "1.5"). */
function dec(value: number): string {
  return formatCount(value, { maxDigits: 4 });
}

/** A relative gap with an ASCII sign and one decimal ("+18.8%", "-5.2%", "0.0%"). */
export function signedRelative(fraction: number): string {
  const text = formatPercent(Math.abs(fraction), { digits: 1 });
  if (text === '0.0%') return text;
  return `${fraction < 0 ? '-' : '+'}${text}`;
}

/** "2x", "1.5x": the multiple as the page names it. */
export function multipleText(trace: LeverageTrace): string {
  return `${dec(trace.leverageRatio)}x`;
}

/** "40 years", "1 year", or "33 months" when the horizon is not whole years. */
export function horizonText(trace: LeverageTrace): string {
  const { months } = trace;
  if (months % 12 === 0) {
    const years = months / 12;
    return `${years} ${years === 1 ? 'year' : 'years'}`;
  }
  return `${months} ${months === 1 ? 'month' : 'months'}`;
}

/** A nominal balance at month `month`, in the active mode. */
function shownAt(nominal: number, mode: DollarDisplayMode, month: number): number {
  return leverageDisplayDollars(nominal, mode, month / 12);
}

/** A nominal balance at the horizon, in the active mode. */
function shown(trace: LeverageTrace, nominal: number, mode: DollarDisplayMode): number {
  return shownAt(nominal, mode, trace.months);
}

/** "1.03^40": the display deflator over the horizon. */
function deflator(trace: LeverageTrace): string {
  return `${dec(1 + DISPLAY_INFLATION_ASSUMPTION)}^${dec(trace.years)}`;
}

function marketsText(trace: LeverageTrace): string {
  return `${formatCount(trace.paths)} ${trace.paths === 1 ? 'market' : 'markets'}`;
}

/** "In today's dollars: future dollars / 1.03^40", then each figure deflated. */
function todayLines(trace: LeverageTrace, figures: readonly { nominal: number; after: string }[]): TraceLine[] {
  return [
    { heading: `In today's dollars, at ${mathRate(DISPLAY_INFLATION_ASSUMPTION)} inflation a year` },
    ...figures.map(({ nominal, after }) => ({
      expression: `${num(nominal)} / ${deflator(trace)}`,
      result: num(shown(trace, nominal, 'today')),
      after,
    })),
  ];
}

// ---------------------------------------------------------------------------
// Titles
// ---------------------------------------------------------------------------

export interface LeverageTitles {
  /** "Is a 2x fund worth it?"; at 1x "What does a 1x fund's fee cost?" (at 1x the funds differ only in fee). */
  page: string;
  inputs: string;
  /** "The 2x fund". */
  fund: string;
  /** "After 40 years". */
  result: string;
  markets: string;
  chart: string;
  timing: string;
  method: string;
}

/** The page title for a ratio; the page shows it from the profile before the first run, so it takes the ratio alone. */
export function pageTitle(leverageRatio: number): string {
  const L = `${dec(leverageRatio)}x`;
  return leverageRatio === 1 ? `What does a ${L} fund's fee cost?` : `Is a ${L} fund worth it?`;
}

export function titles(trace: LeverageTrace): LeverageTitles {
  const L = multipleText(trace);
  return {
    page: pageTitle(trace.leverageRatio),
    inputs: 'What goes in',
    fund: `The ${L} fund`,
    result: `After ${horizonText(trace)}`,
    markets: 'Good and bad markets',
    chart: 'Year by year',
    timing: 'Monthly or once a year',
    method: 'How it is computed',
  };
}

// ---------------------------------------------------------------------------
// Step 1: What goes in
// ---------------------------------------------------------------------------

/** The wire under step 1: "$265,000 paid in over 40 years" (as entered). */
export function paidInLabel(trace: LeverageTrace): string {
  return `${dollars(trace.contributions.total)} paid in over ${horizonText(trace)}`;
}

/** The total paid in, and the yearly amount the start-of-year timing uses. */
export function inputLines(trace: LeverageTrace): TraceLine[] {
  const c = trace.contributions;
  return [
    {
      expression: `${num(c.startingBalance)} + ${num(c.monthly)} x ${trace.months}`,
      result: num(c.total),
      after: 'paid in',
    },
    { expression: `${num(c.monthly)} x 12`, result: num(c.yearly), after: 'a year, for the start-of-year timing' },
  ];
}

// ---------------------------------------------------------------------------
// Step 2: The fund
// ---------------------------------------------------------------------------

export interface DragRow {
  id: 'volatility' | 'financing' | 'fee';
  label: string;
  /** "2.56%". */
  value: string;
  /** The "i" peek; empty for the fee. */
  lines: TraceLine[];
}

export interface DragRows {
  rows: DragRow[];
  /** "Drag a year", "7.95%". */
  total: { label: string; value: string };
}

function volatilityLine(trace: LeverageTrace): ResultLine {
  const L = dec(trace.leverageRatio);
  return {
    expression: `(${L}^2 - ${L}) / 2 x ${dec(trace.model.volatility)}^2`,
    result: costRate(trace.drag.volatility),
  };
}

function financingLine(trace: LeverageTrace): ResultLine {
  return {
    expression: `(${dec(trace.leverageRatio)} - 1) x ${mathRate(trace.model.financingRate)}`,
    result: costRate(trace.drag.financing),
  };
}

function dragTotalLine(trace: LeverageTrace): ResultLine {
  const d = trace.drag;
  return {
    expression: `${costRate(d.volatility)} + ${costRate(d.financing)} + ${costRate(d.expenseRatio)}`,
    result: costRate(d.total),
  };
}

/** Swings cost, Borrowing and Fund fee, each with its formula, and the total drag a year. */
export function dragRows(trace: LeverageTrace): DragRows {
  const d = trace.drag;
  return {
    rows: [
      {
        id: 'volatility',
        label: 'Swings cost',
        value: costRate(d.volatility),
        lines: [volatilityLine(trace), note('a year, from resetting to the multiple every day as the index moves')],
      },
      {
        id: 'financing',
        label: 'Borrowing',
        value: costRate(d.financing),
        lines: [financingLine(trace), 'a year, to borrow the exposure beyond 1x'],
      },
      { id: 'fee', label: 'Fund fee', value: costRate(d.expenseRatio), lines: [] },
    ],
    total: { label: 'Drag a year', value: costRate(d.total) },
  };
}

/** The wire under step 2: "500 markets, the same for both funds". */
export function marketsLabel(trace: LeverageTrace): string {
  return `${marketsText(trace)}, the same for both funds`;
}

/** The drag parts summed, against L times the index return. */
export function fundLines(trace: LeverageTrace): TraceLine[] {
  return [
    { heading: `Drag a year, against ${dec(trace.leverageRatio)} times the index return` },
    { ...volatilityLine(trace), after: 'swings' },
    { ...financingLine(trace), after: 'borrowing' },
    { expression: 'fund fee', result: costRate(trace.drag.expenseRatio), equals: false },
    { ...dragTotalLine(trace), after: 'a year' },
    `the index fund's fee is ${costRate(trace.model.indexExpenseRatio)}`,
  ];
}

// ---------------------------------------------------------------------------
// Step 3: After N years
// ---------------------------------------------------------------------------

function behindLine(trace: LeverageTrace, count: number, share: number, after?: string): TraceLine {
  return { expression: `${formatCount(count)} / ${formatCount(trace.paths)}`, result: mathRate(share), after };
}

export interface ResultHeadline {
  /** "202 of 500". */
  count: string;
  /** "markets where 2x ends behind the index fund". */
  caption: string;
  /** "40%". */
  percent: string;
  /** The count's peek. */
  lines: TraceLine[];
}

export function resultHeadline(trace: LeverageTrace): ResultHeadline {
  const b = trace.behind.dca;
  const L = multipleText(trace);
  return {
    count: `${formatCount(b.count)} of ${formatCount(trace.paths)}`,
    caption: `markets where ${L} ends behind the index fund`,
    percent: wholePercent(b.share),
    lines: [
      behindLine(trace, b.count, b.share),
      note(`a market counts when the ${L} fund's ending balance is below the index fund's`),
    ],
  };
}

/** The heading over the two typical rows. */
export const TYPICAL_HEADING = 'Typical ending balance';

export interface TypicalRow {
  id: 'index' | 'leveraged';
  /** "Index fund", "2x fund". */
  label: string;
  /** The median ending balance in the active mode. */
  value: string;
  /** The peek: its 1-in-10 range and mean (the index row also says what typical means). */
  lines: TraceLine[];
}

function rangeLines(trace: LeverageTrace, stats: PathStats, mode: DollarDisplayMode): TraceLine[] {
  const money = (nominal: number) => dollars(shown(trace, nominal, mode));
  return [
    { expression: '1 in 10 end below', result: money(stats.p10), equals: false },
    { expression: '1 in 10 end above', result: money(stats.p90), equals: false },
    { expression: 'mean', result: money(stats.mean), equals: false },
  ];
}

/** The two median ending balances under monthly contributions. */
export function typicalRows(trace: LeverageTrace, mode: DollarDisplayMode): TypicalRow[] {
  return [
    {
      id: 'index',
      label: 'Index fund',
      value: dollars(shown(trace, trace.index.dca.p50, mode)),
      lines: [`typical: the median of ${marketsText(trace)}`, ...rangeLines(trace, trace.index.dca, mode)],
    },
    {
      id: 'leveraged',
      label: `${multipleText(trace)} fund`,
      value: dollars(shown(trace, trace.leveraged.dca.p50, mode)),
      lines: rangeLines(trace, trace.leveraged.dca, mode),
    },
  ];
}

/** "$145,679 more, +18.8%" / "$12,000 less, -3.1%" / "the same as the index fund". */
function gapText(trace: LeverageTrace, gap: LeverageTraceGap, mode: DollarDisplayMode): string {
  const amount = shown(trace, gap.gap, mode);
  if (num(Math.abs(amount)) === '0') return 'the same as the index fund';
  const relative = gap.relative === null ? '' : `, ${signedRelative(gap.relative)}`;
  return `${dollars(Math.abs(amount))} ${amount < 0 ? 'less' : 'more'}${relative}`;
}

/** The wire under step 3: "2x typical: $145,679 more, +18.8%". */
export function gapLabel(trace: LeverageTrace, mode: DollarDisplayMode): string {
  return `${multipleText(trace)} typical: ${gapText(trace, trace.gaps.dca, mode)}`;
}

function gapLines(trace: LeverageTrace, index: number, leveraged: number, gap: LeverageTraceGap, mode: DollarDisplayMode): TraceLine[] {
  const shownIndex = shown(trace, index, mode);
  const lines: TraceLine[] = [
    { expression: `${num(shown(trace, leveraged, mode))} - ${num(shownIndex)}`, result: num(shown(trace, gap.gap, mode)) },
  ];
  if (gap.relative !== null) {
    lines.push({
      expression: `${num(shown(trace, gap.gap, mode))} / ${num(shownIndex)}`,
      result: signedRelative(gap.relative),
      after: 'of the index fund',
    });
  }
  return lines;
}

/** The count behind, the two medians and their gap, then the conversion to today's dollars when shown. */
export function resultLines(trace: LeverageTrace, mode: DollarDisplayMode): TraceLine[] {
  const b = trace.behind.dca;
  const L = multipleText(trace);
  const lines: TraceLine[] = [
    behindLine(trace, b.count, b.share, `of markets end with ${L} behind`),
    { heading: `Typical ending balance, median of ${marketsText(trace)}` },
    { expression: 'index fund', result: num(shown(trace, trace.index.dca.p50, mode)), equals: false },
    { expression: `${L} fund`, result: num(shown(trace, trace.leveraged.dca.p50, mode)), equals: false },
    ...gapLines(trace, trace.index.dca.p50, trace.leveraged.dca.p50, trace.gaps.dca, mode),
  ];
  if (mode === 'today' && trace.years > 0) {
    lines.push(
      ...todayLines(trace, [
        { nominal: trace.index.dca.p50, after: 'index fund' },
        { nominal: trace.leveraged.dca.p50, after: `${L} fund` },
      ])
    );
  }
  return lines;
}

/** The result as plain text, for Copy. */
export function resultText(trace: LeverageTrace, mode: DollarDisplayMode): string {
  const head = resultHeadline(trace);
  const dollarsName = mode === 'today' ? "today's dollars" : 'future dollars';
  return [
    `${titles(trace).result}: ${head.count} ${head.caption} (${head.percent})`,
    `${TYPICAL_HEADING}, ${dollarsName}:`,
    ...typicalRows(trace, mode).map((row) => `${row.label}: ${row.value}`),
    gapLabel(trace, mode),
  ].join('\n');
}

// ---------------------------------------------------------------------------
// Step 4: Good and bad markets
// ---------------------------------------------------------------------------

/** The two column heads of the Index | 2x tables (steps 4 and 6). */
export function tableHeads(trace: LeverageTrace): { index: string; leveraged: string } {
  return { index: 'Index', leveraged: multipleText(trace) };
}

export interface MarketRow {
  id: 'p10' | 'p50' | 'p90' | 'drawdown';
  label: string;
  index: string;
  leveraged: string;
  /** The "i" peek; empty except on Worst fall. */
  lines: TraceLine[];
}

function recoveryLine(label: string, drawdown: number, gain: number | null): TraceLine {
  if (gain === null) return { expression: `${label}: a 100% fall`, result: 'no recovery', equals: false };
  return { expression: `${label}: 1 / (1 - ${mathRate(drawdown)}) - 1`, result: wholePercent(gain) };
}

/** Worst fall's peek: the gain each typical worst fall needs to get back to its peak. */
export function recoveryLines(trace: LeverageTrace): TraceLine[] {
  const d = trace.drawdown;
  return [
    note('the typical largest fall from a peak, and the gain that gets back to it'),
    recoveryLine('index fund', d.index.median, d.index.recoveryGain),
    recoveryLine(`${multipleText(trace)} fund`, d.leveraged.median, d.leveraged.recoveryGain),
  ];
}

/** The Index | 2x table: the 10th, 50th and 90th percentile ending balances, and the median worst fall. */
export function marketRows(trace: LeverageTrace, mode: DollarDisplayMode): MarketRow[] {
  const money = (nominal: number) => dollars(shown(trace, nominal, mode));
  const i = trace.index.dca;
  const l = trace.leveraged.dca;
  return [
    { id: 'p10', label: '1 in 10 end below', index: money(i.p10), leveraged: money(l.p10), lines: [] },
    { id: 'p50', label: 'Typical', index: money(i.p50), leveraged: money(l.p50), lines: [] },
    { id: 'p90', label: '1 in 10 end above', index: money(i.p90), leveraged: money(l.p90), lines: [] },
    {
      id: 'drawdown',
      label: 'Worst fall',
      index: wholePercent(trace.drawdown.index.median),
      leveraged: wholePercent(trace.drawdown.leveraged.median),
      lines: recoveryLines(trace),
    },
  ];
}

/** "Months 2x trailed the index", "194 of 480" (the median across markets, rounded). */
export function monthsBehindRow(trace: LeverageTrace): { label: string; value: string } {
  return {
    label: `Months ${multipleText(trace)} trailed the index`,
    value: `${num(trace.monthsBehind.median)} of ${formatCount(trace.monthsBehind.months)}`,
  };
}

/** How each row of the table is read from the markets. */
export function marketLines(trace: LeverageTrace): TraceLine[] {
  const markets = marketsText(trace);
  const L = multipleText(trace);
  return [
    note(`each row sorts the ${markets}' ending balances for each fund`),
    note('1 in 10 end below: the 10th percentile; typical: the median; 1 in 10 end above: the 90th percentile'),
    note('a percentile between two balances is interpolated from the two nearest'),
    note(`worst fall: the fund price's largest drop from a peak, read at month ends; the median of ${markets}`),
    note(`months trailed: in each market, the months the ${L} balance was below the index balance`),
    {
      expression: `median of ${markets}`,
      result: `${formatCount(trace.monthsBehind.median, { maxDigits: 1 })} of ${formatCount(trace.monthsBehind.months)}`,
      equals: false,
      after: 'months',
    },
  ];
}

// ---------------------------------------------------------------------------
// Step 5: Year by year
// ---------------------------------------------------------------------------

/** A series point in the active mode, each balance converted at its own month. */
export function chartPoints(trace: LeverageTrace, mode: DollarDisplayMode): LeverageTracePoint[] {
  return trace.series.map((point) => ({
    month: point.month,
    years: point.years,
    indexMedian: shownAt(point.indexMedian, mode, point.month),
    leveragedMedian: shownAt(point.leveragedMedian, mode, point.month),
    leveragedP10: shownAt(point.leveragedP10, mode, point.month),
  }));
}

export interface KeyPoint {
  /** The line it marks: leveragedMedian, indexMedian, leveragedP10. */
  id: 'leveragedMedian' | 'indexMedian' | 'leveragedP10';
  /** 1, 2, 3 in this fixed order. */
  number: number;
  /** The balance at the horizon in the active mode, for the marker. */
  balance: number;
  /** "2x typical, $922,371". */
  label: string;
}

/** The three numbered points at the horizon: 2x typical, index typical, 2x in a bad market (10th percentile). */
export function keyPoints(trace: LeverageTrace, mode: DollarDisplayMode): KeyPoint[] {
  const L = multipleText(trace);
  const e = trace.end;
  const at = (nominal: number) => shownAt(nominal, mode, e.month);
  const leveraged = at(e.leveragedMedian);
  const index = at(e.indexMedian);
  const bad = at(e.leveragedP10);
  return [
    { id: 'leveragedMedian', number: 1, balance: leveraged, label: `${L} typical, ${dollars(leveraged)}` },
    { id: 'indexMedian', number: 2, balance: index, label: `index typical, ${dollars(index)}` },
    { id: 'leveragedP10', number: 3, balance: bad, label: `${L} in a bad market, ${dollars(bad)}` },
  ];
}

/** The chart's accessible name: "Balance by year in today's dollars, after 40 years: 2x typical, $922,371; ...". */
export function chartLabel(trace: LeverageTrace, mode: DollarDisplayMode): string {
  const dollarsName = mode === 'today' ? "today's dollars" : 'future dollars';
  return `Balance by year in ${dollarsName}, after ${horizonText(trace)}: ${keyPoints(trace, mode)
    .map((point) => point.label)
    .join('; ')}`;
}

/** What each line of the chart is. */
export function chartLines(trace: LeverageTrace): TraceLine[] {
  const markets = marketsText(trace);
  const L = multipleText(trace);
  // The series always holds month 0 and the last month (at least 1).
  const step = trace.series[1].month === 1 ? 'each month' : 'each year';
  return [
    note(`${step}: the median of ${markets} for each fund, and the ${L} fund's 10th percentile (a bad market)`),
    note('monthly contributions; each median is taken at its own time, so a line need not follow one market'),
  ];
}

// ---------------------------------------------------------------------------
// Step 6: Monthly or once a year
// ---------------------------------------------------------------------------

export interface TimingRow {
  id: 'monthly' | 'yearStart';
  /** "Monthly, $500", "Start of each year, $6,000" (as entered). */
  label: string;
  /** The median ending balances in the active mode. */
  index: string;
  leveraged: string;
}

export function timingRows(trace: LeverageTrace, mode: DollarDisplayMode): TimingRow[] {
  const money = (nominal: number) => dollars(shown(trace, nominal, mode));
  const c = trace.contributions;
  return [
    {
      id: 'monthly',
      label: `Monthly, ${dollars(c.monthly)}`,
      index: money(trace.index.dca.p50),
      leveraged: money(trace.leveraged.dca.p50),
    },
    {
      id: 'yearStart',
      label: `Start of each year, ${dollars(c.yearly)}`,
      index: money(trace.index.yearStart.p50),
      leveraged: money(trace.leveraged.yearStart.p50),
    },
  ];
}

/** "2x ends behind", "40% monthly, 40% yearly". */
export function timingBehindRow(trace: LeverageTrace): { label: string; value: string } {
  const b = trace.behind;
  return {
    label: `${multipleText(trace)} ends behind`,
    value: `${wholePercent(b.dca.share)} monthly, ${wholePercent(b.yearStart.share)} yearly`,
  };
}

/** Each timing's gap and relative gap, and its count behind. */
export function timingLines(trace: LeverageTrace, mode: DollarDisplayMode): TraceLine[] {
  const c = trace.contributions;
  const b = trace.behind;
  return [
    { heading: `Monthly, ${num(c.monthly)} at the start of every month` },
    ...gapLines(trace, trace.index.dca.p50, trace.leveraged.dca.p50, trace.gaps.dca, mode),
    behindLine(trace, b.dca.count, b.dca.share, 'end behind'),
    { heading: `Start of each year, ${num(c.yearly)} in the first month of each year` },
    ...gapLines(trace, trace.index.yearStart.p50, trace.leveraged.yearStart.p50, trace.gaps.yearStart, mode),
    behindLine(trace, b.yearStart.count, b.yearStart.share, 'end behind'),
    note(`both timings pay in ${num(c.total)} and use the same markets`),
  ];
}

// ---------------------------------------------------------------------------
// Step 7: How it is computed
// ---------------------------------------------------------------------------

export interface MethodText {
  /** Two plain sentences on leveraged-fund risk. */
  risk: string[];
  /** The model with this run's numbers. */
  lines: TraceLine[];
  notModeled: string[];
  /** The defaults the assumptions start from (sourced constants). */
  defaults: string[];
}

function contributionModelLines(trace: LeverageTrace): TraceLine[] {
  const c = trace.contributions;
  if (!(c.monthly > 0)) {
    return [note(`no monthly amount: both timings hold only the starting ${num(c.startingBalance)}`)];
  }
  const lines: TraceLine[] = [
    `monthly: balance = (balance + ${num(c.monthly)}) x e^r, every month`,
    `start of each year: balance = (balance + ${num(c.yearly)}) x e^r in the first month of each year, balance x e^r in the others`,
  ];
  if (c.lastYearMonths < 12) {
    lines.push({
      expression: `the last ${c.lastYearMonths} months get ${num(c.yearly)} x ${c.lastYearMonths} / 12`,
      result: num(c.lastYearStartDeposit),
    });
  }
  return lines;
}

/** The risk sentences, the model with this run's numbers, what it leaves out, and the default assumptions. */
export function methodText(trace: LeverageTrace): MethodText {
  const m = trace.model;
  const L = multipleText(trace);
  const multiplier = trace.leverageRatio === 1 ? 'z' : `${dec(trace.leverageRatio)} z`;
  const fixed = m.leveragedFixedMonthly;
  const d = trace.drag;
  return {
    risk: [
      'Leveraged funds reset their exposure every day, so over periods longer than a day their return can differ from the stated multiple of the index.',
      'A severe fall in the index can erase most of the investment.',
    ],
    lines: [
      { heading: `Each month, in each of ${marketsText(trace)}` },
      { expression: `sigma_m = ${dec(m.volatility)} / sqrt(12)`, result: monthlyRate(m.sigmaMonthly) },
      {
        expression: `mu_m = (ln(1 + ${dec(m.meanReturn)}) - ${dec(m.volatility)}^2 / 2) / 12`,
        result: monthlyRate(m.driftMonthly),
      },
      `z ~ Normal(${monthlyRate(m.driftMonthly)}, ${monthlyRate(m.sigmaMonthly)}): the index's log return`,
      { expression: `index fund r = z - ${costRate(m.indexExpenseRatio)} / 12`, result: `z - ${monthlyRate(m.indexCostMonthly)}` },
      {
        expression: `${L} fund r = ${multiplier} - (${costRate(d.volatility)} + ${costRate(d.financing)} + ${costRate(d.expenseRatio)}) / 12`,
        result: `${multiplier} ${fixed < 0 ? '-' : '+'} ${monthlyRate(Math.abs(fixed))}`,
      },
      { heading: 'Balances' },
      ...contributionModelLines(trace),
      note(`r is that fund's log return for the month; every stream starts at ${num(trace.contributions.startingBalance)}`),
      { heading: 'Markets' },
      note(`both funds and both timings use the same ${formatCount(trace.months)} draws in each market (seed ${trace.seed})`),
      note(
        `with ${marketsText(trace)} the shares and medians carry sampling error of a few percentage points; it shrinks with 1 / sqrt(markets)`
      ),
    ],
    notModeled: [
      'Volatility that changes from month to month',
      'The extra loss of daily resets in violent months',
      'Fat-tailed returns',
      'A replay of historical S&P 500 returns',
      'Pausing contributions during a fall',
      'Contribution growth',
      'De-leveraging rules',
      'Taxes',
    ],
    defaults: [
      `Leveraged fund fee ${costRate(PROSHARES_SSO_EXPENSE_RATIO)} (ProShares SSO)`,
      `Index fund fee ${costRate(INDEX_FUND_EXPENSE_RATIO)} (VOO, IVV)`,
      `Borrowing ${mathRate(DEFAULT_FINANCING_RATE)}: a 3-month Treasury bill rate of about ${mathRate(SHORT_RATE_ASSUMPTION)} plus ${formatCount(SWAP_FINANCING_SPREAD * 100, { maxDigits: 2 })} point`,
      `Index return ${mathRate(SP500_LONG_RUN_NOMINAL_RETURN)} a year, volatility ${mathRate(SP500_LONG_RUN_VOLATILITY)} (long-run S&P 500)`,
      `${formatCount(DEFAULT_LEVERAGE_PATHS)} markets, seed ${DEFAULT_LEVERAGE_SEED}`,
    ],
  };
}
