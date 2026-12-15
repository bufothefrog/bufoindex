/**
 * The paycheck page's figures and math lines, read from the engine's own
 * trace (PaycheckTrace in lib/calculations/paycheckTrace.ts). Pure: nothing
 * here recomputes a figure the engine produced; it rounds the trace's raw
 * floats for display through lib/format.ts and lays them out as the lines
 * MathPanel and InfoPeek print. Every string is plain ASCII.
 */

import type { MathLine } from '@/components/flow';
import { HIGH_INTEREST_THRESHOLD } from '@/lib/calculations/contributionLimits';
import type {
  PaycheckStepFigures,
  PaycheckTrace,
  PaycheckTraceStep,
} from '@/lib/calculations/paycheckTrace';
import type { PaycheckStepId, StepState } from '@/lib/calculations/stepStatus';
import { formatCount, formatCurrency, formatPercent } from '@/lib/format';
import type { AllocationResult, SkippedItem } from '@/lib/types';
import { displayDollars, type DollarDisplayMode } from '@/lib/utils/displayDollars';

/** One line of shown math (components/flow MathLines). */
export type TraceLine = MathLine;

// ---------------------------------------------------------------------------
// Number formats
// ---------------------------------------------------------------------------

function hasCents(amount: number): boolean {
  return Math.abs(amount - Math.round(amount)) >= 0.005;
}

/** Inside math: whole dollars, or cents when the amount has them ($3,000; $1,384.62). */
export function money(amount: number): string {
  return formatCurrency(amount, { cents: hasCents(amount) });
}

/** A label or a row figure: whole dollars ($1,027). */
export function dollars(amount: number): string {
  return formatCurrency(amount);
}

/** Whole dollars with a leading + or - ("+$424,794", "-$1,200", "$0"). */
export function signedDollars(amount: number): string {
  const text = formatCurrency(Math.abs(amount));
  if (text === formatCurrency(0)) return text;
  return `${amount < 0 ? '-' : '+'}${text}`;
}

/** Like money, with a leading + or - ("+$424,794.43", "-$357.69", "$0"). */
export function signedMoney(amount: number): string {
  const text = money(Math.abs(amount));
  if (text === money(0)) return text;
  return `${amount < 0 ? '-' : '+'}${text}`;
}

/** A rate in a label: 0 to 1 decimals ("6%", "20.5%"). */
export function rate(fraction: number): string {
  return formatPercent(fraction);
}

/** A rate inside math, at most two decimals so the product checks ("38.95%", "31.3%"). */
export function mathRate(fraction: number): string {
  return `${formatCount(fraction * 100, { maxDigits: 2 })}%`;
}

function per(trace: PaycheckTrace): string {
  return String(trace.periodsPerYear);
}

// ---------------------------------------------------------------------------
// Step 1: Paycheck
// ---------------------------------------------------------------------------

/** The wire under step 1: the take-home ("$2,550"). */
export function takeHomeLabel(trace: PaycheckTrace): string {
  return dollars(trace.pay.net);
}

/** Gross less the deferrals less taxes, the effective rate, and the match. */
export function payLines(trace: PaycheckTrace): TraceLine[] {
  const { pay } = trace;
  const terms = [money(pay.gross)];
  if (pay.traditional > 0) terms.push(`${money(pay.traditional)} pre-tax 401(k)`);
  if (pay.roth > 0) terms.push(`${money(pay.roth)} Roth 401(k)`);
  terms.push(`${money(pay.residualTaxes)} taxes`);
  const lines: TraceLine[] = [
    { expression: terms.join(' - '), result: money(pay.net), after: 'take-home' },
    {
      expression: `${money(pay.residualTaxes)} / ${money(pay.taxable)} taxable`,
      result: mathRate(pay.effectiveRate),
      after: 'effective rate',
    },
  ];
  if (pay.match > 0) lines.push({ expression: 'employer match', result: money(pay.match), equals: false, after: 'on top of pay' });
  return lines;
}

// ---------------------------------------------------------------------------
// Step 2: Spending
// ---------------------------------------------------------------------------

/** "$3,000 x 12 / 26 = $1,384.62 bills". */
function conversionLine(trace: PaycheckTrace, monthly: number, perPaycheck: number, label: string): TraceLine {
  return { expression: `${money(monthly)} x 12 / ${per(trace)}`, result: money(perPaycheck), after: label };
}

/** The wire under step 2: "$2,550 - $1,385 - $138 = $1,027" (", $0 to place" after a negative). */
export function toPlaceLabel(trace: PaycheckTrace): string {
  const sum = `${dollars(trace.pay.net)} - ${dollars(trace.necessary.perPaycheck)} - ${dollars(trace.funMoney.perPaycheck)}`;
  if (trace.toPlaceBeforeClamp < 0) return `${sum} = ${signedDollars(trace.toPlaceBeforeClamp)}, ${dollars(trace.toPlace)} to place`;
  return `${sum} = ${dollars(trace.toPlace)}`;
}

/** Each monthly amount per paycheck, then what is left to place. */
export function spendingLines(trace: PaycheckTrace): TraceLine[] {
  const left =
    trace.toPlaceBeforeClamp < 0
      ? { expression: `${money(trace.pay.net)} - ${money(trace.necessary.perPaycheck)} - ${money(trace.funMoney.perPaycheck)}`, result: signedMoney(trace.toPlaceBeforeClamp), tone: 'warning' as const, after: `(${money(trace.toPlace)} to place)` }
      : { expression: `${money(trace.pay.net)} - ${money(trace.necessary.perPaycheck)} - ${money(trace.funMoney.perPaycheck)}`, result: money(trace.toPlace), after: 'to place' };
  return [
    conversionLine(trace, trace.necessary.monthly, trace.necessary.perPaycheck, 'bills'),
    conversionLine(trace, trace.funMoney.monthly, trace.funMoney.perPaycheck, 'fun'),
    left,
  ];
}

// ---------------------------------------------------------------------------
// Step 4: In order
// ---------------------------------------------------------------------------

export type RowTag = 'short' | 'none' | 'full' | 'open' | 'note';

const TAGS: Readonly<Record<StepState, { tag: RowTag; text: string }>> = {
  urgent: { tag: 'short', text: 'Short' },
  'not-applicable': { tag: 'none', text: 'None' },
  complete: { tag: 'full', text: 'Full' },
  open: { tag: 'open', text: 'Open' },
};

const ROW_LABELS: Readonly<Record<PaycheckStepId, string>> = {
  'employer-match': '401(k) match',
  'high-interest-debt': `Debt above ${rate(HIGH_INTEREST_THRESHOLD)}`,
  'emergency-full': 'Emergency fund',
  'hsa-max': 'HSA',
  'roth-ira': 'Roth IRA',
  'additional-401k': '401(k)',
  'mega-backdoor': 'After-tax 401(k)',
  'taxable-investment': 'Taxable',
};

/** The steps that always get a row; the last two show only when money reaches them. */
const ALWAYS_SHOWN: ReadonlySet<PaycheckStepId> = new Set([
  'employer-match',
  'high-interest-debt',
  'emergency-full',
  'hsa-max',
  'roth-ira',
  'additional-401k',
]);

export interface OrderRow {
  /** The step's id, or the note's id on a Note row. */
  id: string;
  label: string;
  tag: RowTag;
  /** "Short", "None", "Full", "Open". */
  tagText: string;
  /** The allocation per paycheck ("$80"), the balance of a full emergency fund ("$9,000"), or null. */
  figure: string | null;
  /** The peek: the figures behind the status and the amount, then the step's notes. */
  lines: TraceLine[];
  /** Ids of result.skippedItems this row's peek carries. */
  noteIds: string[];
}

function amountOf(result: AllocationResult, step: PaycheckTraceStep): number | null {
  return step.allocationIndex === null ? null : result.allocations[step.allocationIndex].amount;
}

/** "min($702.31, $581.54 cash) = $581.54" when the cash left set the amount. */
function cashBoundLine(room: number, step: PaycheckTraceStep, amount: number): TraceLine {
  return { expression: `min(${money(room)}, ${money(step.cashBefore)} cash)`, result: money(amount) };
}

function perPaycheckLine(trace: PaycheckTrace, room: number, roomPerPaycheck: number): TraceLine {
  return { expression: `${money(room)} / ${per(trace)}`, result: money(roomPerPaycheck), after: 'a paycheck' };
}

function noteLines(result: AllocationResult, ids: readonly string[]): TraceLine[] {
  return ids
    .map((id) => result.skippedItems.find((item) => item.id === id))
    .filter((item): item is SkippedItem => item !== undefined)
    .map((item) =>
      item.opportunityCost.annual > 0
        ? { expression: item.item, result: money(item.opportunityCost.annual), equals: false, after: 'a year' }
        : item.item
    );
}

/** The lines behind one step's status and amount, from its figures. */
function figureLines(trace: PaycheckTrace, step: PaycheckTraceStep, f: PaycheckStepFigures, amount: number | null): TraceLine[] {
  const bound = (room: number): TraceLine[] => (amount !== null && step.binding === 'cash' ? [cashBoundLine(room, step, amount)] : []);
  switch (f.kind) {
    case 'employer-match': {
      const lines: TraceLine[] = [
        { expression: `${mathRate(f.limitRate)} x ${money(f.annualSalary)}`, result: money(f.limitAnnual), after: 'a year matched' },
        { expression: `${mathRate(f.currentRate)} x ${money(f.annualSalary)}`, result: money(f.currentAnnual), after: 'a year put in' },
      ];
      if (f.shortPerPaycheck > 0) {
        lines.push({
          expression: `(${money(f.limitAnnual)} - ${money(f.currentAnnual)}) / ${per(trace)}`,
          result: money(f.shortPerPaycheck),
          after: 'a paycheck short',
        });
      } else {
        lines.push('full match');
      }
      return [...lines, ...bound(f.shortPerPaycheck)];
    }
    case 'high-interest-debt': {
      const lines: TraceLine[] = [
        { expression: `${f.name} at ${mathRate(f.rate)}`, result: money(f.balance), equals: false, after: 'balance' },
        { expression: `${money(f.minimumMonthly)} x 12 / ${per(trace)}`, result: money(f.minimumPerPaycheck), after: 'minimum a paycheck' },
        { expression: `${money(f.balance)} - ${money(f.minimumPerPaycheck)}`, result: money(f.room), after: 'room for extra' },
      ];
      return [...lines, ...bound(f.room)];
    }
    case 'emergency-full': {
      if (step.skipReason === 'no-target') return ['no target: expenses or months are 0'];
      const lines: TraceLine[] = [
        { expression: `${formatCount(f.targetMonths)} months x ${money(f.monthlyExpenses)}`, result: money(f.target), after: 'target' },
        { expression: 'held', result: money(f.held), equals: false },
      ];
      if (f.needed > 0) lines.push({ expression: `${money(f.target)} - ${money(f.held)}`, result: money(f.needed), after: 'to go' });
      return [...lines, ...bound(f.needed)];
    }
    case 'hsa-max': {
      const limit: TraceLine =
        f.catchUp > 0
          ? { expression: `${money(f.baseLimit)} ${f.coverage} + ${money(f.catchUp)} catch-up`, result: money(f.limit), after: 'limit a year' }
          : { expression: `${f.coverage} limit`, result: money(f.limit), equals: false, after: 'a year' };
      const lines: TraceLine[] = [
        limit,
        {
          expression: `${money(f.limit)} - ${money(f.employerAnnual)} employer - ${money(f.currentMonthly)} x 12`,
          result: money(f.room),
          after: 'room a year',
        },
      ];
      lines.push(f.room > 0 ? perPaycheckLine(trace, f.room, f.roomPerPaycheck) : 'at the limit');
      return [...lines, ...bound(f.roomPerPaycheck)];
    }
    case 'roth-ira': {
      if (step.skipReason === 'income') {
        return [{ expression: `income ${money(f.annualIncome)}`, result: `over ${money(f.phaseoutEnd)}`, equals: false, after: 'phase-out end' }];
      }
      const limit: TraceLine =
        f.phaseoutFraction === null
          ? { expression: 'IRA limit', result: money(f.limit), equals: false, after: 'a year' }
          : {
              expression: `floor(${money(f.baseLimit)} x (1 - ${mathRate(f.phaseoutFraction)}))`,
              result: money(f.limit),
              after: 'limit in the phase-out',
            };
      const lines: TraceLine[] = [
        limit,
        { expression: `${money(f.limit)} - ${money(f.currentMonthly)} x 12`, result: money(f.room), after: 'room a year' },
      ];
      if (f.room > 0) lines.push(perPaycheckLine(trace, f.room, f.roomPerPaycheck));
      else lines.push('at the limit');
      if (step.skipReason === 'below-minimum') lines.push(`under the ${money(f.minimum)} minimum`);
      if (step.skipReason === 'traditional-preferred') lines.push('Traditional preferred at this bracket');
      return [...lines, ...bound(f.roomPerPaycheck)];
    }
    case 'additional-401k': {
      const terms = [money(f.limit), money(f.currentAnnual)];
      if (f.plannedAnnual > 0) terms.push(`${money(f.plannedAnnual)} match step`);
      const lines: TraceLine[] = [
        { expression: '402(g) limit', result: money(f.limit), equals: false, after: 'a year' },
        { expression: terms.join(' - '), result: money(f.room), after: 'room a year' },
      ];
      if (f.room > 0) lines.push(perPaycheckLine(trace, f.room, f.roomPerPaycheck));
      else lines.push('at the limit');
      if (step.skipReason === 'below-minimum') lines.push(`under the ${money(f.minimum)} minimum`);
      return [...lines, ...bound(f.roomPerPaycheck)];
    }
    case 'mega-backdoor': {
      if (step.skipReason === 'income') {
        return [{ expression: `income ${money(f.annualIncome)}`, result: `under ${money(f.incomeFloor)}`, equals: false }];
      }
      const lines: TraceLine[] = [
        { expression: '415(c) limit', result: money(f.limit), equals: false, after: 'a year' },
        {
          expression: `${money(f.limit)} - ${money(f.currentAnnual)} - ${money(f.employerMatchAnnual)} match - ${money(f.plannedAnnual)} earlier`,
          result: money(f.room),
          after: 'room a year',
        },
      ];
      if (f.room > 0) lines.push(perPaycheckLine(trace, f.room, f.roomPerPaycheck));
      else lines.push('at the limit');
      if (step.skipReason === 'below-minimum') lines.push(`under the ${money(f.minimum)} minimum`);
      return [...lines, ...bound(f.roomPerPaycheck)];
    }
    case 'taxable-investment':
      return [{ expression: 'cash left', result: money(step.cashBefore), equals: false }];
  }
}

const NOT_AVAILABLE: Readonly<Record<PaycheckStepId, string>> = {
  'employer-match': 'no 401(k) match on file',
  'high-interest-debt': `no debt above ${rate(HIGH_INTEREST_THRESHOLD)}`,
  'emergency-full': 'no target',
  'hsa-max': 'not HSA eligible',
  'roth-ira': 'not eligible',
  'additional-401k': 'no 401(k) on file',
  'mega-backdoor': 'no after-tax 401(k)',
  'taxable-investment': 'nothing left',
};

/** The peek lines of one step: its figures, or why it has none, then its notes. */
export function stepLines(result: AllocationResult, step: PaycheckTraceStep): TraceLine[] {
  const notes = noteLines(result, step.noteIds);
  if (!step.ran) return ['not reached: no money left to place', ...notes];
  if (!step.figures) return [NOT_AVAILABLE[step.id], ...notes];
  return [...figureLines(result.trace, step, step.figures, amountOf(result, step)), ...notes];
}

/**
 * A row's tag, from what the engine did rather than the status rule alone
 * (the rule ignores some inputs the engine uses): a step skipped as not
 * available or for income is None, one with no room or no target left is
 * Full, and otherwise the status rule's tag stands.
 */
export function rowTag(step: Pick<PaycheckTraceStep, 'state' | 'skipReason'>): { tag: RowTag; text: string } {
  switch (step.skipReason) {
    case 'not-available':
    case 'income':
      return TAGS['not-applicable'];
    case 'no-room':
    case 'no-target':
      return TAGS.complete;
    default:
      return TAGS[step.state];
  }
}

/** The rows of step 4, in the engine's order. */
export function orderRows(result: AllocationResult): OrderRow[] {
  return result.trace.steps
    .filter((step) => ALWAYS_SHOWN.has(step.id) || step.allocationIndex !== null)
    .map((step): OrderRow => {
      const amount = amountOf(result, step);
      const f = step.figures;
      const figure =
        amount !== null
          ? dollars(amount)
          : f?.kind === 'emergency-full' && step.state === 'complete'
            ? dollars(f.held)
            : null;
      const { tag, text } = rowTag(step);
      return {
        id: step.id,
        label: ROW_LABELS[step.id],
        tag,
        tagText: text,
        figure,
        lines: stepLines(result, step),
        noteIds: step.noteIds,
      };
    });
}

/**
 * The notes that belong to no step (trace.otherNoteIds, low-interest debt),
 * as extra rows after the steps, tagged Note; the figure is the note's
 * yearly cost when it has one.
 */
export function noteRows(result: AllocationResult): OrderRow[] {
  return result.trace.otherNoteIds.flatMap((id): OrderRow[] => {
    const item = result.skippedItems.find((note) => note.id === id);
    if (!item) return [];
    const cost = item.opportunityCost.annual;
    return [
      {
        id: item.id,
        label: item.item,
        tag: 'note',
        tagText: 'Note',
        figure: cost > 0 ? `${dollars(cost)} a year` : null,
        lines: noteLines(result, [id]),
        noteIds: [id],
      },
    ];
  });
}

/** The Show math panel of step 4: a heading per row, then its lines. */
export function orderMathLines(rows: readonly OrderRow[]): TraceLine[] {
  return rows.flatMap((row) => [{ heading: `${row.label}  ${row.tagText}${row.figure ? `  ${row.figure}` : ''}` }, ...row.lines]);
}

// ---------------------------------------------------------------------------
// Step 5: Do this each paycheck
// ---------------------------------------------------------------------------

export interface ResultLine {
  /** The allocation's id ("employer-match"). */
  id: string;
  stepId: PaycheckStepId;
  /** "401(k)", "HSA", "Roth IRA", "Card". */
  title: string;
  /** "4% -> 6%" for a percent-of-pay account, shown beside the title; null otherwise. */
  change: string | null;
  /** The amount per paycheck: "$80". */
  amount: string;
  /**
   * The small line under the title: a dollar change that does not start from $0
   * ("$92 -> $288"), then the consequence ("adds $40 match", "avoids up to
   * $1,200 interest a year", "reaches $9,000"), joined with ", "; or null.
   */
  detail: string | null;
  /** The peek: what bound the amount, then its tax effect. */
  lines: TraceLine[];
}

/** A dollar account's change, or null when it starts from $0 (the amount beside it already says it). */
export function dollarChange(before: number, after: number): string | null {
  return before > 0 ? `${dollars(before)} -> ${dollars(after)}` : null;
}

/** The small line: the dollar change, then the consequence. */
export function detailOf(change: string | null, consequence: string | null): string | null {
  const parts = [change, consequence].filter((part): part is string => part !== null);
  return parts.length > 0 ? parts.join(', ') : null;
}

function taxLine(amount: number, preTaxShare: number, taxRate: number, taxSaving: number): TraceLine {
  if (!(taxSaving > 0)) return 'after-tax: no tax saved now';
  const share = preTaxShare === 1 ? '' : ` x ${mathRate(preTaxShare)} pre-tax`;
  return { expression: `${money(amount)}${share} x ${mathRate(taxRate)}`, result: money(taxSaving), after: 'tax saved' };
}

function resultLine(result: AllocationResult, step: PaycheckTraceStep, amount: number): ResultLine {
  const { trace } = result;
  const allocation = result.allocations[step.allocationIndex!];
  const f = step.figures!;
  const base = { id: allocation.id, stepId: step.id, amount: dollars(amount) };
  const bound = (room: number, roomLine: TraceLine): TraceLine =>
    step.binding === 'cash' ? cashBoundLine(room, step, amount) : roomLine;
  switch (f.kind) {
    case 'employer-match':
      return {
        ...base,
        title: '401(k)',
        change: `${rate(f.currentRate)} -> ${rate(f.rateAfter)}`,
        detail: `adds ${dollars(f.matchAdded)} match`,
        lines: [
          bound(f.shortPerPaycheck, { expression: 'short of the full match', result: money(f.shortPerPaycheck), equals: false }),
          { expression: `${mathRate(f.matchRate)} x ${money(amount)}`, result: money(f.matchAdded), after: 'match' },
          taxLine(amount, f.preTaxShare, f.incomeTaxRate, f.taxSaving),
        ],
      };
    case 'high-interest-debt':
      return {
        ...base,
        title: f.name,
        change: null,
        detail: `avoids up to ${dollars(f.annualInterestSaved)} interest a year`,
        lines: [
          bound(f.room, { expression: `${money(f.balance)} - ${money(f.minimumPerPaycheck)} minimum`, result: money(f.room), after: 'the rest of the balance' }),
          {
            expression: `min(${money(amount)} x ${per(trace)} x ${mathRate(f.rate)} x 0.5, ${money(f.maxAnnualInterest)})`,
            result: money(f.annualInterestSaved),
            after: 'interest a year',
          },
        ],
      };
    case 'emergency-full':
      return {
        ...base,
        title: 'Emergency fund',
        change: null,
        detail: step.binding === 'room' ? `reaches ${dollars(f.target)}` : null,
        lines: [
          bound(f.needed, { expression: `${money(f.target)} - ${money(f.held)}`, result: money(f.needed), after: 'to the target' }),
          `held at ${mathRate(f.apy)} APY`,
        ],
      };
    case 'hsa-max':
      return {
        ...base,
        title: 'HSA',
        change: null,
        detail: detailOf(dollarChange(f.beforePerPaycheck, f.afterPerPaycheck), null),
        lines: [
          bound(f.roomPerPaycheck, { expression: `${money(f.room)} / ${per(trace)}`, result: money(f.roomPerPaycheck), after: 'to the limit' }),
          taxLine(amount, 1, f.taxRate, f.taxSaving),
        ],
      };
    case 'roth-ira':
      return {
        ...base,
        title: 'Roth IRA',
        change: null,
        detail: detailOf(dollarChange(f.beforePerPaycheck, f.afterPerPaycheck), null),
        lines: [
          bound(f.roomPerPaycheck, { expression: `${money(f.room)} / ${per(trace)}`, result: money(f.roomPerPaycheck), after: 'to the limit' }),
          'after-tax: no tax saved now',
        ],
      };
    case 'additional-401k':
      return {
        ...base,
        title: f.recommendation === 'roth' ? 'Roth 401(k)' : f.recommendation === 'traditional' ? 'Traditional 401(k)' : '401(k)',
        change: f.rateBefore !== null && f.rateAfter !== null ? `${rate(f.rateBefore)} -> ${rate(f.rateAfter)}` : null,
        detail: null,
        lines: [
          bound(f.roomPerPaycheck, { expression: `${money(f.room)} / ${per(trace)}`, result: money(f.roomPerPaycheck), after: 'to the limit' }),
          taxLine(amount, f.preTaxShare, f.incomeTaxRate, f.taxSaving),
        ],
      };
    case 'mega-backdoor':
      return {
        ...base,
        title: 'After-tax 401(k)',
        change: null,
        detail: null,
        lines: [
          bound(f.roomPerPaycheck, { expression: `${money(f.room)} / ${per(trace)}`, result: money(f.roomPerPaycheck), after: 'to the limit' }),
          'converted to Roth: no tax saved now',
        ],
      };
    case 'taxable-investment':
      return {
        ...base,
        title: 'Taxable',
        change: null,
        detail: null,
        lines: [{ expression: 'cash left', result: money(amount), equals: false }],
      };
  }
}

/** One line per allocation, in the engine's order. */
export function resultLines(result: AllocationResult): ResultLine[] {
  return result.trace.steps.flatMap((step) => {
    const amount = amountOf(result, step);
    return amount === null || !step.figures ? [] : [resultLine(result, step, amount)];
  });
}

/** "$0 left": the money no step took. */
export function leftText(trace: PaycheckTrace): string {
  return `${dollars(trace.leftover)} left`;
}

/** The wire under step 5: "$1,027 a paycheck". */
export function placedLabel(trace: PaycheckTrace): string {
  return `${dollars(trace.placed)} a paycheck`;
}

function lineHeading(line: ResultLine): string {
  return [line.title, line.change, line.amount].filter((part): part is string => part !== null).join('  ');
}

/** The Show math panel of step 5: a heading per line, its peek lines, then what is left. */
export function planMathLines(lines: readonly ResultLine[], trace: PaycheckTrace): TraceLine[] {
  return [...lines.flatMap((line) => [{ heading: lineHeading(line) }, ...line.lines]), { heading: leftText(trace) }];
}

/** The plan as plain text, for Copy. */
export function planText(lines: readonly ResultLine[], trace: PaycheckTrace): string {
  if (lines.length === 0) return 'Nothing to place this paycheck.';
  const rows = lines.map((line) => {
    const head = line.change ? `${line.title} ${line.change}` : line.title;
    return `${head}: ${line.amount}${line.detail ? ` (${line.detail})` : ''}`;
  });
  return [`Each paycheck: ${dollars(trace.toPlace)} to place`, ...rows, leftText(trace)].join('\n');
}

// ---------------------------------------------------------------------------
// Step 6: In 10 years
// ---------------------------------------------------------------------------

/**
 * Which dollars step 6 shows: the projection runs in nominal dollars, and
 * today's dollars divide by (1 + inflationRate)^years for display only.
 */
export interface TenYearDisplay {
  mode: DollarDisplayMode;
  inflationRate: number;
}

const NOMINAL: TenYearDisplay = { mode: 'nominal', inflationRate: 0 };

function shown(trace: PaycheckTrace, nominal: number, display: TenYearDisplay): number {
  return displayDollars(nominal, display.mode, display.inflationRate, trace.projection.years);
}

export interface TenYearRow {
  label: 'Today' | 'This plan';
  value: string;
  /** This row's balance over the larger of the two, 0..1, for the bar. */
  fraction: number;
}

/** Today's split against this plan, after the horizon, in the dollars shown. */
export function tenYearRows(trace: PaycheckTrace, display: TenYearDisplay = NOMINAL): TenYearRow[] {
  const { current, plan } = trace.projection;
  const top = Math.max(current.tenYear, plan.tenYear);
  // Deflating both by one factor keeps the ratio, so the bars do not change.
  const share = (v: number) => (top > 0 ? Math.max(0, v) / top : 0);
  return [
    { label: 'Today', value: dollars(shown(trace, current.tenYear, display)), fraction: share(current.tenYear) },
    { label: 'This plan', value: dollars(shown(trace, plan.tenYear, display)), fraction: share(plan.tenYear) },
  ];
}

/** The step 6 header: "+$424,794", in the dollars shown. */
export function differenceText(trace: PaycheckTrace, display: TenYearDisplay = NOMINAL): string {
  return signedDollars(shown(trace, trace.projection.difference, display));
}

/** The assumptions and the yearly streams behind the two balances, then the conversion to today's dollars when shown. */
export function tenYearLines(trace: PaycheckTrace, display: TenYearDisplay = NOMINAL): TraceLine[] {
  const p = trace.projection;
  const plan = p.plan;
  const lines: TraceLine[] = [
    `${p.years} years, invested at ${mathRate(p.marketReturn)} a year, cash at ${mathRate(p.cashReturn)}`,
    { expression: 'starting net worth, both', result: money(p.startingNetWorth), equals: false },
    {
      expression: `today: ${money(p.current.deferral)} 401(k) + ${money(p.current.match)} match + ${mathRate(p.baselineSavingRate)} x ${money(p.leftoverAnnual)} left over`,
      result: money(p.current.total),
      after: 'a year',
    },
    {
      expression: `plan: ${money(plan.deferral)} 401(k) + ${money(plan.match)} match + ${money(plan.taxSavings)} tax saved + ${money(plan.fromTakeHome)} placed`,
      result: money(plan.total),
      after: 'a year',
    },
  ];
  if (plan.cash > 0) lines.push({ expression: 'of which cash', result: money(plan.cash), equals: false, after: `at ${mathRate(p.cashReturn)}` });
  if (plan.debt > 0) lines.push({ expression: 'of which debt paid', result: money(plan.debt), equals: false, after: `at ${mathRate(p.debtReturn)}` });
  lines.push({
    expression: `${money(plan.tenYear)} - ${money(p.current.tenYear)}`,
    result: signedMoney(p.difference),
  });
  if (display.mode === 'today') {
    const factor = `(1 + ${mathRate(display.inflationRate)})^${p.years}`;
    const planToday = shown(trace, plan.tenYear, display);
    const currentToday = shown(trace, p.current.tenYear, display);
    lines.push(
      `in today's dollars, at ${mathRate(display.inflationRate)} inflation a year:`,
      { expression: `${money(p.current.tenYear)} / ${factor}`, result: money(currentToday), after: 'today' },
      { expression: `${money(plan.tenYear)} / ${factor}`, result: money(planToday), after: 'this plan' },
      { expression: `${money(planToday)} - ${money(currentToday)}`, result: signedMoney(shown(trace, p.difference, display)) }
    );
  }
  return lines;
}
