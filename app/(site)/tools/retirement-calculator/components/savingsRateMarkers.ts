/**
 * The visitor's own position on the "If I save more or less" chart: their
 * current savings rate (a level dashed line), the point on the curve at their
 * planned retirement age, the two as numbered key points, the sentence that
 * says both, and the curve as math lines.
 *
 * Display only: it reads the curve from lib/calculations/savingsRate and the
 * inputs the engine already has, and feeds nothing back into a calculation.
 */

import { yearStartShareOf } from '@/lib/calculations/contributionSchedule';
import type { RetirementInputs } from '@/lib/calculations/retirement';
import {
  requiredSavingsCurve,
  type SavingsRateInputs,
  type SavingsRatePoint,
} from '@/lib/calculations/savingsRate';
import { formatCount, formatPercent } from '@/lib/format';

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
  const { startingAge, targetIncome, startingBalance, accumulationReturn, currentIncome } = inputs;
  const curve = requiredSavingsCurve({
    startingAge,
    targetIncome,
    startingBalance,
    accumulationReturn,
    currentIncome,
    yearStartShare: yearStartShareOf(inputs.monthlySavings, inputs.yearStartSavings),
  });

  const hasIncome = Number.isFinite(currentIncome) && currentIncome > 0;
  if (!hasIncome) {
    return { curve, currentSavingsRate: null, plannedPoint: null, ageRange: null, sentence: '' };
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

  return { curve, currentSavingsRate, plannedPoint, ageRange, sentence };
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

/** The curve as math lines: each retirement age, its level monthly saving and that share of pay. */
export function savingsRateLines(markers: SavingsRateMarkers): string[] {
  if (markers.curve.length === 0) return ['no retirement age from 45 to 70 is ten years away'];
  return [
    "today's dollars; the monthly saving that, with today's balance, grows to the 4% balance for the target",
    ...markers.curve.map(
      (p) =>
        `retire at ${p.retirementAge}: ${formatCount(p.requiredMonthlySavings, { maxDigits: 0 })} a month = ${formatCount(p.requiredSavingsRate, { maxDigits: 1 })}% of pay`
    ),
  ];
}
