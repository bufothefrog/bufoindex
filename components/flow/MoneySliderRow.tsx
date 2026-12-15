'use client';

import React, { useState } from 'react';
import { SliderRow, type SliderRowProps } from './SliderRow';

/** Typed amounts may go well past the slider. */
const TYPED_MAX = 100_000_000;

export interface MoneySliderRowProps extends Omit<SliderRowProps, 'max' | 'inputMax' | 'prefix'> {
  /** The slider's smallest max; it grows when a typed amount goes past it. */
  floor: number;
  /** Upper bound for a typed amount (default $100,000,000). */
  inputMax?: number;
}

function roundUp(value: number): number {
  return Math.ceil(value / 1000) * 1000;
}

/**
 * A SliderRow for a dollar amount with no upper bound: the slider spans
 * 0 to max(floor, twice the amount), grows when a typed amount passes it,
 * and never shrinks while the page is open, so a drag does not rescale it.
 */
export function MoneySliderRow({ floor, inputMax = TYPED_MAX, value, ...props }: MoneySliderRowProps) {
  const [max, setMax] = useState(() => Math.max(floor, roundUp(value * 2)));
  const sliderMax = value > max ? roundUp(value * 2) : max;
  if (sliderMax !== max) setMax(sliderMax);
  return <SliderRow {...props} value={value} max={sliderMax} inputMax={inputMax} prefix="$" />;
}

export default MoneySliderRow;
