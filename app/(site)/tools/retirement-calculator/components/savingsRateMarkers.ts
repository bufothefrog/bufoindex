/**
 * The visitor's own position on the "If I save more or less" chart: their
 * current savings rate (a level dashed line), the point on the curve at their
 * planned retirement age, the two as numbered key points, the sentence that
 * says both, and the curve as math lines.
 *
 * Display only: it reads the curve from lib/calculations/savingsRate (each
 * point carries the figures its math prints) and the inputs the engine
 * already has, and feeds nothing back into a calculation.
 */

import type { MathLine } from '@/components/flow';
import { yearStartShareOf } from '@/lib/calculations/contributionSchedule';
import { RetirementConstants } from '@/lib/constants/retirement';
import type { RetirementInputs } from '@/lib/calculations/retirement';
import {
  requiredSavingsCurve,
  type SavingsRateInputs,
  type SavingsRatePoint,
} from '@/lib/calculations/savingsRate';
import { growth, mathRate, num } from '@/lib/calculators/retirement/traceLines';
import { formatCount, formatPercent } from '@/lib/format';
import { toTodaysDollars, type DollarDisplayMode } from '@/lib/utils/displayDollars';

/**
 * The inputs the markers read: the curve's own plus savings, the yearly part
 * of the savings and retirement age. The curve's start-of-year share comes
 * from monthlySavings and yearStartSavings (yearStartShareOf).
 */
export type SavingsRateMarkerInputs = Omit<SavingsRateInputs, 'yearStartShare'> &
  Pick<RetirementInputs, 'monthlySavings' | 'retirementAge' | 'yearStartSavings'>;

export interface SavingsRateMarkers {
  /** The required-savings curve, one point per retirement age. */
  curve: SavingsRatePoint[];
  /** The plan's own figures the math lines quote. */
  basis: Pick<
    SavingsRateInputs,
    'targetIncome' | 'startingBalance' | 'currentIncome' | 'inflationRate' | 'riskProfile' | 'startingAge'
  > & { retirementAge: number; yearStartShare: number };
  /**
   * monthlySavings * 12 / currentIncome in percent (the engine's formula), or
   * null when there is no positive income to divide by.
   */
  currentSavingsRate: number | null;
  /** The curve's point at the planned retirement age, or null when it is not plotted. */
  plannedPoint: SavingsRatePoint | null;
  /** The plotted age range, or null when the curve is empty. */
  ageRange: { from: number; to: number } | null;
  /** The text alternative; empty when there is nothing to say. */
  sentence: string;
}

/** A percent (0 to 100 and beyond) as whole percent text, "12%". */
const wholePercent = (percent: number) => formatPercent(percent / 100, { digits: 0 });

function plannedAgeSentence(
  age: number,
  point: SavingsRatePoint | null,
  range: { from: number; to: number } | null,
): string {
  if (!range) return '';
  if (!point) {
    return `Retiring at ${age} is outside the plotted ages (${range.from} to ${range.to}).`;
  }
  if (point.requiredSavingsRate <= 0) {
    return `Retiring at ${age} needs no further savings: the starting balance alone reaches the target.`;
  }
  if (point.requiredSavingsRate >= 100) {
    return `Retiring at ${age} needs 100% of current income or more.`;
  }
  return `Retiring at ${age} needs about ${wholePercent(point.requiredSavingsRate)}.`;
}

/**
 * The markers and the sentence for one set of inputs. With no positive
 * income every rate on the curve is undefined, so there is no marker and no
 * sentence at all.
 */
export function savingsRateMarkers(inputs: SavingsRateMarkerInputs): SavingsRateMarkers {
  const { startingAge, targetIncome, startingBalance, accumulationReturn, currentIncome, inflationRate, riskProfile } = inputs;
  const yearStartShare = yearStartShareOf(inputs.monthlySavings, inputs.yearStartSavings);
  const curve = requiredSavingsCurve({
    startingAge,
    targetIncome,
    startingBalance,
    accumulationReturn,
    currentIncome,
    inflationRate,
    riskProfile,
    yearStartShare,
  });

  const hasIncome = Number.isFinite(currentIncome) && currentIncome > 0;
  const basis = {
    targetIncome,
    startingBalance,
    currentIncome,
    inflationRate,
    riskProfile,
    startingAge,
    retirementAge: inputs.retirementAge,
    yearStartShare,
  };
  if (!hasIncome) {
    return { curve, basis, currentSavingsRate: null, plannedPoint: null, ageRange: null, sentence: '' };
  }

  const currentSavingsRate = ((inputs.monthlySavings * 12) / currentIncome) * 100;
  const ageRange =
    curve.length > 0
      ? { from: curve[0].retirementAge, to: curve[curve.length - 1].retirementAge }
      : null;
  const plannedPoint = curve.find(p => p.retirementAge === inputs.retirementAge) ?? null;

  const sentence = [
    `Your current savings rate is ${wholePercent(currentSavingsRate)}.`,
    plannedAgeSentence(inputs.retirementAge, plannedPoint, ageRange),
  ]
    .filter(Boolean)
    .join(' ');

  return { curve, basis, currentSavingsRate, plannedPoint, ageRange, sentence };
}

export interface SavingsRateKeyPoint {
  id: 'rate' | 'planned';
  /** The planned age on the curve; null for the current rate, a level line across the chart. */
  age: number | null;
  /** The savings rate in percent, where the marker sits. */
  rate: number;
  /** "saving 14% of pay now", "65: needs about 9%". */
  label: string;
}

/** The chart's named points: the current savings rate, then the planned age when it is plotted. */
export function savingsRateKeyPoints(markers: SavingsRateMarkers): SavingsRateKeyPoint[] {
  const points: SavingsRateKeyPoint[] = [];
  const { currentSavingsRate, plannedPoint } = markers;
  if (currentSavingsRate !== null) {
    points.push({ id: 'rate', age: null, rate: currentSavingsRate, label: `saving ${wholePercent(currentSavingsRate)} of pay now` });
  }
  if (plannedPoint) {
    const r = plannedPoint.requiredSavingsRate;
    const need = r <= 0 ? 'needs nothing more' : r >= 100 ? 'needs 100% of pay or more' : `needs about ${wholePercent(r)}`;
    points.push({ id: 'planned', age: plannedPoint.retirementAge, rate: r, label: `${plannedPoint.retirementAge}: ${need}` });
  }
  return points;
}

function yearsText(n: number): string {
  return `${n} ${n === 1 ? 'year' : 'years'}`;
}

/** How the balance grows on this plan, as step 4 words it. */
function growthNote(markers: SavingsRateMarkers): string {
  const first = markers.curve[0];
  return markers.basis.riskProfile === 'tdf'
    ? "each year grows at the target-date fund's return for that year's age"
    : `the balance grows at ${mathRate(first.firstReturn)} a year`;
}

/** One age worked through: its need, what today's balance and 1 a month grow to, the saving and its share of pay. */
function workedAge(markers: SavingsRateMarkers, p: SavingsRatePoint, mode: DollarDisplayMode): MathLine[] {
  const b = markers.basis;
  const perDollar = formatCount(p.growthPerMonthlyDollar, { maxDigits: 2 });
  const share = b.yearStartShare > 0 ? `, ${formatPercent(b.yearStartShare, { digits: 0 })} of it at each year start,` : '';
  const lines: MathLine[] = [
    { heading: `Retire at ${p.retirementAge}` },
    { expression: `${num(b.targetIncome)} x ${growth(b.inflationRate, p.years)}`, result: num(p.inflatedTargetIncome), after: `a year at ${p.retirementAge}` },
    { expression: `${num(p.inflatedTargetIncome)} / ${mathRate(RetirementConstants.WITHDRAWAL_RATE)}`, result: num(p.requiredBalance), after: 'need' },
  ];
  if (mode === 'today' && p.years > 0) {
    lines.push({
      expression: `${num(p.requiredBalance)} / ${growth(b.inflationRate, p.years)}`,
      result: num(toTodaysDollars(p.requiredBalance, b.inflationRate, p.years)),
      after: "need in today's dollars",
    });
  }
  if (b.riskProfile === 'tdf') {
    lines.push(
      { note: `the target-date fund's return runs from ${mathRate(p.firstReturn)} at ${b.startingAge} to ${mathRate(p.lastReturn)} at ${p.retirementAge - 1}` },
      { expression: `${num(b.startingBalance)} grown ${yearsText(p.years)}`, result: num(p.startingBalanceGrowth), after: "from today's balance" }
    );
  } else {
    lines.push({
      expression: `${num(b.startingBalance)} x ${growth(p.firstReturn, p.years)}`,
      result: num(p.startingBalanceGrowth),
      after: "from today's balance",
    });
  }
  lines.push({ expression: `1 a month${share} for ${yearsText(p.years)}`, result: perDollar, after: 'per 1 a month' });
  if (p.requiredMonthlySavings <= 0) {
    lines.push({ note: `${num(p.startingBalanceGrowth)} from today's balance already covers the ${num(p.requiredBalance)} need, so no further saving is needed` });
    return lines;
  }
  lines.push({
    expression: `(${num(p.requiredBalance)} - ${num(p.startingBalanceGrowth)}) / ${perDollar}`,
    result: num(p.requiredMonthlySavings),
    after: 'a month',
  });
  if (b.currentIncome > 0) {
    lines.push(
      p.requiredSavingsRate >= 100
        ? { note: `${num(p.requiredMonthlySavings)} a month x 12 is at least the whole ${num(b.currentIncome)} yearly pay, so the curve stops at 100%` }
        : {
            expression: `${num(p.requiredMonthlySavings)} x 12 / ${num(b.currentIncome)}`,
            result: `${formatCount(p.requiredSavingsRate, { maxDigits: 1 })}%`,
            after: 'of pay',
          }
    );
  }
  return lines;
}

/**
 * The curve as math lines: the rule, the planned age worked through (when it
 * is plotted), then each retirement age with its level monthly saving and
 * that share of pay.
 */
export function savingsRateLines(markers: SavingsRateMarkers, mode: DollarDisplayMode = 'nominal'): MathLine[] {
  if (markers.curve.length === 0) return ['no retirement age from 45 to 70 is ten years away'];
  const b = markers.basis;
  const planned = markers.curve.find((p) => p.retirementAge === b.retirementAge);
  return [
    {
      note: `For each age: the need as in step 4 (the target income inflated to that age, over ${mathRate(RetirementConstants.WITHDRAWAL_RATE)}), and the saving, held flat from today, that with today's balance grows to it; ${growthNote(markers)}. Like step 4, the need leaves out Social Security and healthcare.`,
    },
    ...(planned ? workedAge(markers, planned, mode) : []),
    { heading: 'Every age' },
    ...markers.curve.map(
      (p) =>
        `retire at ${p.retirementAge}: ${formatCount(p.requiredMonthlySavings, { maxDigits: 0 })} a month = ${formatCount(p.requiredSavingsRate, { maxDigits: 1 })}% of pay`
    ),
  ];
}
