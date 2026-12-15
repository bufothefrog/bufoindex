/**
 * Axis ticks and tick labels for the plain-SVG charts of the flow pages.
 * Pure: it picks round numbers for an axis and writes them short.
 */

import { formatCount } from '@/lib/format';

/** The multipliers a tick step may take, per power of ten. */
const NICE = [1, 2, 2.5, 4, 5, 10] as const;

/** The smallest round step at or above `raw` (1, 2, 2.5, 4 or 5 times a power of ten). */
export function niceStep(raw: number): number {
  if (!Number.isFinite(raw) || raw <= 0) return 1;
  const power = 10 ** Math.floor(Math.log10(raw));
  const fraction = raw / power;
  const pick = NICE.find((n) => n >= fraction - 1e-9) ?? 10;
  return pick * power;
}

/**
 * Ticks from 0 to the first round number at or above `max`, about `count`
 * of them (0 included). A max of 0 or less gives [0, 1].
 */
export function valueTicks(max: number, count: number): number[] {
  if (!Number.isFinite(max) || max <= 0) return [0, 1];
  const step = niceStep(max / Math.max(1, count - 1));
  const top = Math.ceil(max / step - 1e-9) * step;
  const ticks: number[] = [];
  for (let v = 0; v <= top + step / 2; v += step) ticks.push(Number(v.toFixed(6)));
  return ticks;
}

/**
 * Ticks along a whole-number range (ages), starting at `from`, about `count`
 * of them, at a round step; `to` is added when the step leaves it at least
 * half a step past the last tick, so the end of the range is named.
 */
export function rangeTicks(from: number, to: number, count: number): number[] {
  if (to <= from) return [from];
  const step = Math.max(1, niceStep((to - from) / Math.max(1, count - 1)));
  const ticks: number[] = [];
  for (let v = from; v <= to; v += step) ticks.push(v);
  const last = ticks[ticks.length - 1];
  if (to - last >= step / 2) ticks.push(to);
  return ticks;
}

/**
 * A tick label, no currency sign, in one unit for the whole axis, picked by
 * its top tick: millions from 1M ("0.4M", "1.2M"), else thousands ("40K",
 * "120K"), else the number.
 */
export function compactTick(value: number, top: number = value): string {
  if (value === 0) return '0';
  const scale = Math.abs(top);
  if (scale >= 1_000_000) return `${formatCount(value / 1_000_000, { maxDigits: 2 })}M`;
  if (scale >= 1_000) return `${formatCount(value / 1_000, { maxDigits: 1 })}K`;
  return formatCount(value, { maxDigits: 2 });
}

/** A percent tick, the value already in percent: "0%", "25%". */
export function percentTick(value: number): string {
  return `${formatCount(value, { maxDigits: 1 })}%`;
}

/**
 * A tick label in its own unit, no currency sign: thousands below a million
 * ("250K", "750K"), millions from there ("1M", "1.25M"), else the number.
 */
export function ownUnitTick(value: number): string {
  return compactTick(value, value);
}
