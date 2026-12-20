/**
 * The Priorities trace formatted for the page: row labels, tags, figures and
 * the math behind each. Every figure comes from the trace. Pure.
 */

import type { MathLine } from '@/components/flow';
import type { ChoreId, LeverId, LeverState, PrioritiesTrace } from '@/lib/calculations/priorities';
import { HIGH_INTEREST_THRESHOLD } from '@/lib/calculations/contributionLimits';
import { formatCount, formatCurrency, formatPercent } from '@/lib/format';

const dollars = (amount: number) => formatCurrency(amount);
/** 0 to 1 decimals ("4%", "22.4%"); two under 1% so the portfolio chores read ("0.14%"). */
const rate = (fraction: number) => (fraction > 0 && fraction < 0.01 ? formatPercent(fraction, { digits: 2 }) : formatPercent(fraction));
const runs = (count: number, of: number) => `${formatCount(count)} of ${formatCount(of)}`;

export type LeverTag = 'now' | 'next' | 'done';

export interface LeverRow {
  id: LeverId;
  label: string;
  tag: LeverTag;
  tagText: string;
  figure: string;
  lines: MathLine[];
}

const LABELS: Readonly<Record<LeverId, string>> = {
  match: 'Full 401(k) match',
  debt: `Debt above ${rate(HIGH_INTEREST_THRESHOLD)}`,
  emergency: 'Emergency fund',
  saving: 'Saving for retirement',
};

const TAG_TEXT: Readonly<Record<LeverState, string>> = { now: 'Now', next: 'Next', done: 'Done' };

function matchLines(t: PrioritiesTrace): MathLine[] {
  const { match } = t;
  const ratio = t.matchRatio === 1 ? '' : ` x ${rate(t.matchRatio)}`;
  return [
    { expression: `min(${rate(t.yourRate)}, ${rate(t.matchUpTo)})${ratio}`, result: rate(match.matchedRate), after: 'matched' },
    {
      expression: `(${rate(t.matchUpTo)}${ratio} - ${rate(match.matchedRate)}) x ${dollars(t.pay)}`,
      result: dollars(match.missedPerYear),
      after: 'missed a year',
    },
  ];
}

function debtLines(t: PrioritiesTrace): MathLine[] {
  return [{ expression: `${dollars(t.debt.balance)} x ${rate(t.debt.rate)}`, result: dollars(t.debt.interestPerYear), after: 'interest a year' }];
}

function emergencyLines(t: PrioritiesTrace): MathLine[] {
  const e = t.emergency;
  const monthly = e.months > 0 ? e.target / e.months : 0;
  return [
    { expression: `${formatCount(e.months)} x ${dollars(monthly)}`, result: dollars(e.target), after: 'target' },
    { expression: `max(0, ${dollars(e.target)} - ${dollars(e.have)})`, result: dollars(e.short), after: 'short' },
  ];
}

function savingLines(t: PrioritiesTrace): MathLine[] {
  const s = t.saving;
  const lines: MathLine[] = [
    { expression: `${rate(t.yourRate)} + ${rate(t.match.matchedRate)} match`, result: rate(s.totalRate), after: 'of pay' },
    { expression: `${rate(s.totalRate)} x ${dollars(t.pay)}`, result: dollars(s.totalPerYear), after: 'a year' },
    { expression: `runs with money at ${s.lifeExpectancy}`, result: runs(s.successes, s.runs), equals: false },
  ];
  if (s.neededRate !== null && s.neededChance !== null && s.extraPerYear !== null) {
    lines.push(
      { heading: `To reach ${rate(s.onTrackAt)} of runs` },
      { expression: `lowest rate in 0.5% steps`, result: rate(s.neededRate), equals: false, after: `(${rate(s.neededChance)} of runs)` },
      { expression: `(${rate(s.neededRate)} - ${rate(s.totalRate)}) x ${dollars(t.pay)}`, result: dollars(s.extraPerYear), after: 'more a year' }
    );
  }
  if (s.outOfReach) lines.push({ note: `Even 60% of pay does not reach ${rate(s.onTrackAt)} of runs.` });
  if (s.guideRate !== null) lines.push({ note: `For comparison, Fidelity's rule of thumb for your age: ${rate(s.guideRate)} of pay, match included.` });
  return lines;
}

function figure(t: PrioritiesTrace, id: LeverId): string {
  switch (id) {
    case 'match':
      return t.match.missedRate > 0 ? `${dollars(t.match.missedPerYear)} a year` : 'Full';
    case 'debt':
      return t.debt.balance > 0 ? `${dollars(t.debt.interestPerYear)} a year` : 'None';
    case 'emergency':
      return t.emergency.short > 0 ? `${dollars(t.emergency.short)} short` : 'Full';
    case 'saving':
      if (t.saving.outOfReach) return 'Out of reach';
      return t.saving.extraPerYear !== null ? `${dollars(t.saving.extraPerYear)} a year` : runs(t.saving.successes, t.saving.runs);
  }
}

const LINES: Readonly<Record<LeverId, (t: PrioritiesTrace) => MathLine[]>> = {
  match: matchLines,
  debt: debtLines,
  emergency: emergencyLines,
  saving: savingLines,
};

/** Step 4: the four levers in order, each with its tag, figure and math. */
export function leverRows(t: PrioritiesTrace): LeverRow[] {
  return t.levers.map((lever) => ({
    id: lever.id,
    label: LABELS[lever.id],
    tag: lever.state,
    tagText: TAG_TEXT[lever.state],
    figure: figure(t, lever.id),
    lines: LINES[lever.id](t),
  }));
}

export interface StartHere {
  title: string;
  figure: string;
  caption: string;
  /** Where to work on it. */
  tool: 'paycheck' | 'retirement';
  lines: MathLine[];
}

/** Step 5: the first open lever as the answer, or the basics done. */
export function startHere(t: PrioritiesTrace): StartHere {
  const s = t.saving;
  switch (t.first) {
    case 'match':
      return {
        title: 'Get the full match',
        figure: `+${dollars(t.match.missedPerYear)} a year`,
        caption: `from your employer if you put in ${rate(t.matchUpTo)} of pay instead of ${rate(t.yourRate)}`,
        tool: 'paycheck',
        lines: matchLines(t),
      };
    case 'debt':
      return {
        title: `Pay off the ${rate(t.debt.rate)} debt`,
        figure: `${dollars(t.debt.interestPerYear)} a year`,
        caption: `in interest on ${dollars(t.debt.balance)}`,
        tool: 'paycheck',
        lines: debtLines(t),
      };
    case 'emergency':
      return {
        title: 'Build the emergency fund',
        figure: `${dollars(t.emergency.short)} to go`,
        caption: `to ${formatCount(t.emergency.months)} months of must-pay costs (${dollars(t.emergency.target)})`,
        tool: 'paycheck',
        lines: emergencyLines(t),
      };
    case 'saving':
      if (s.outOfReach || s.neededRate === null) {
        return {
          title: 'Change the plan',
          figure: runs(s.successes, s.runs),
          caption: `runs last to ${s.lifeExpectancy}; even 60% of pay does not reach ${rate(s.onTrackAt)}. Retire later or spend less.`,
          tool: 'retirement',
          lines: savingLines(t),
        };
      }
      return {
        title: 'Save more',
        figure: `${rate(s.neededRate)} of pay`,
        caption: `+${dollars(s.extraPerYear ?? 0)} a year; ${runs(s.successes, s.runs)} runs last to ${s.lifeExpectancy} now`,
        tool: 'retirement',
        lines: savingLines(t),
      };
    case null:
      return {
        title: 'The basics are done',
        figure: runs(s.successes, s.runs),
        caption: `runs last to ${s.lifeExpectancy}. What is left is small.`,
        tool: 'retirement',
        lines: savingLines(t),
      };
  }
}

export interface ChoreRow {
  id: ChoreId;
  label: string;
  figure: string;
  lines: MathLine[];
}

const CHORE_LABELS: Readonly<Record<ChoreId, string>> = {
  fees: 'Low-cost funds',
  rebalancing: 'Rebalancing',
  placement: 'Account placement',
};

/** Step 6: the portfolio chores, sized on the balance, for comparison with the levers. */
export function choreRows(t: PrioritiesTrace): ChoreRow[] {
  return t.chores.map((c) => {
    const range = c.rateLow === c.rateHigh ? rate(c.rateHigh) : `${rate(c.rateLow)} to ${rate(c.rateHigh)}`;
    const amount =
      c.perYearLow === c.perYearHigh
        ? dollars(c.perYearHigh)
        : c.perYearLow === 0
          ? `up to ${dollars(c.perYearHigh)}`
          : `${dollars(c.perYearLow)} to ${dollars(c.perYearHigh)}`;
    return {
      id: c.id,
      label: CHORE_LABELS[c.id],
      figure: `${amount} a year`,
      lines: [
        { expression: `${dollars(c.balance)} x ${range}`, result: amount, equals: c.perYearLow === c.perYearHigh, after: 'a year' },
        { note: "Vanguard's 2022 estimate of what it adds each year; the three overlap, so they do not add up." },
      ],
    };
  });
}

/** The wire under Saving now: "4% of pay, $4,160 a year". */
export function savingWire(t: PrioritiesTrace): string {
  return `${rate(t.saving.totalRate)} of pay, ${dollars(t.saving.totalPerYear)} a year`;
}

/** The wire into the answer: "3 of 4 to do". */
export function todoWire(t: PrioritiesTrace): string {
  const open = t.levers.filter((l) => l.state !== 'done').length;
  return open === 0 ? 'All four done' : `${open} of 4 to do`;
}

/** "70%", "80%" for the on-track chips. */
export function onTrackLabel(fraction: number): string {
  return rate(fraction);
}
