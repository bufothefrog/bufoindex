'use client';

import React, { useId, useState } from 'react';
import { Slider } from '@/components/ui/slider';
import { cn } from '@/lib/utils';

export interface RangeSliderRowProps {
  label: string;
  /** The low and the high end. */
  value: readonly [number, number];
  onChange: (value: [number, number]) => void;
  /** Each thumb's accessible name: ["Fun at least", "Fun at most"]. */
  thumbLabels: readonly [string, string];
  /** The slider's smallest max; it grows when the high end passes it and never shrinks while the page is open. */
  floor: number;
  min?: number;
  /** Slider and arrow-key step (default 10). */
  step?: number;
  /** Marks the row invalid without a message (the caller shows it elsewhere). */
  invalid?: boolean;
  className?: string;
}

function roundUp(value: number): number {
  return Math.ceil(value / 1000) * 1000;
}

const money = (amount: number) => `$${amount.toLocaleString('en-US', { maximumFractionDigits: 0 })}`;

/**
 * A dollar range in one flow row: the label, one slider with two thumbs and
 * "$A - $B" in mono (on a phone the slider goes under the label and figure). The thumbs cannot cross, so a drag never sets the low
 * end above the high one. The slider spans min to max(floor, twice the high
 * end), like MoneySliderRow.
 */
export function RangeSliderRow({
  label,
  value,
  onChange,
  thumbLabels,
  floor,
  min = 0,
  step = 10,
  invalid = false,
  className,
}: RangeSliderRowProps) {
  const labelId = useId();
  const [low, high] = value;
  const [max, setMax] = useState(() => Math.max(floor, roundUp(high * 2)));
  const sliderMax = high > max ? roundUp(high * 2) : max;
  if (sliderMax !== max) setMax(sliderMax);

  return (
    <div className={cn('py-1.5', className)}>
      <div
        role="group"
        aria-labelledby={labelId}
        className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-2 gap-y-2.5 sm:grid-cols-[110px_minmax(0,1fr)_auto] sm:gap-3"
      >
        <span id={labelId} className={cn('min-w-0 text-row', invalid && 'text-negative')}>
          {label}
        </span>
        {/* On a phone the slider takes its own full-width line, so two thumbs have room to part. */}
        <span className={cn('font-mono text-row font-semibold whitespace-nowrap sm:order-last', invalid && 'text-negative')}>
          {money(low)} - {money(high)}
        </span>
        <Slider
          value={[Math.min(low, sliderMax), Math.min(high, sliderMax)]}
          onValueChange={([nextLow, nextHigh]: number[]) => onChange([nextLow, nextHigh])}
          min={min}
          max={sliderMax}
          step={step}
          thumbLabels={thumbLabels}
          aria-invalid={invalid ? true : undefined}
          className="col-span-2 sm:col-span-1"
        />
      </div>
    </div>
  );
}

export default RangeSliderRow;
