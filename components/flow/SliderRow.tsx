import React, { useId, useState } from 'react';
import { cn } from '@/lib/utils';
import { Slider } from '@/components/ui/slider';

export interface SliderRowProps {
  /** Unique on the page; the typed box's id derives from it. */
  name: string;
  label: string;
  value: number;
  onChange: (value: number) => void;
  min: number;
  max: number;
  /** Upper bound for a typed value when it may pass the slider's max (default: max). */
  inputMax?: number;
  /** Slider and arrow-key step (default 1); typed values round to its decimals. */
  step?: number;
  /** Written around the typed value, e.g. "$" or "%". */
  prefix?: string;
  suffix?: string;
  /** Marks the row invalid; the message prints under the row. */
  error?: string;
  /** Marks the row invalid without a message (the caller shows it elsewhere). */
  invalid?: boolean;
  disabled?: boolean;
  /** A small control after the typed value (a Remove button); the row gains a fourth column for it. */
  action?: React.ReactNode;
  /** A small tag under the label (an "auto" tag), kept out of the slider's width. */
  labelTag?: React.ReactNode;
  /** wide gives the label 90px on a phone (5rem by default), so labels such as "Bills a month" stay on one line. */
  labelWidth?: 'default' | 'wide';
  className?: string;
}

function stepDecimals(step: number): number {
  const [, fraction = ''] = String(step).split('.');
  return fraction.length;
}

/**
 * One row of a flow step: label, slider and the typed value, with no help
 * text. Built from the Slider primitive and a mono text box that reads as
 * the bold value until hovered or focused (the approved artboard draws no
 * box); a typed value
 * commits on Enter or blur, clamped to the bounds (inputMax, when given,
 * lets it pass the slider's max), and Escape drops it.
 */
export function SliderRow({
  name,
  label,
  value,
  onChange,
  min,
  max,
  inputMax,
  step = 1,
  prefix,
  suffix,
  error,
  invalid = false,
  disabled = false,
  action,
  labelTag,
  labelWidth = 'default',
  className,
}: SliderRowProps) {
  const labelId = useId();
  const errorId = useId();
  const inputId = `slider-row-${name}`;
  const decimals = stepDecimals(step);
  const isInvalid = invalid || Boolean(error);
  // null while the box is not being edited, so the committed value shows.
  const [draft, setDraft] = useState<string | null>(null);

  // The prefix and suffix sit in the text itself so they hug the number; parsing strips them.
  const shown =
    draft ?? `${prefix ?? ''}${value.toLocaleString('en-US', { maximumFractionDigits: decimals })}${suffix ?? ''}`;

  // Steps such as 0.1 accumulate binary noise (0.5 + 6 * 0.1); round it off.
  const commitNumber = (next: number) => onChange(Number(next.toFixed(decimals)));

  const commitDraft = () => {
    if (draft === null) return;
    const parsed = parseFloat(draft.replace(/[^\d.-]/g, ''));
    setDraft(null);
    if (Number.isFinite(parsed)) commitNumber(Math.min(inputMax ?? max, Math.max(min, parsed)));
  };

  return (
    <div className={cn('py-1.5', className)}>
      <div
        className={cn(
          'grid items-center gap-2 sm:gap-3',
          labelWidth === 'wide'
            ? action
              ? 'grid-cols-[minmax(0,90px)_minmax(0,1fr)_4.75rem_auto] sm:grid-cols-[110px_minmax(0,1fr)_88px_auto]'
              : 'grid-cols-[minmax(0,90px)_minmax(0,1fr)_4.75rem] sm:grid-cols-[110px_minmax(0,1fr)_88px]'
            : action
              ? 'grid-cols-[minmax(0,5rem)_minmax(0,1fr)_4.75rem_auto] sm:grid-cols-[110px_minmax(0,1fr)_88px_auto]'
              : 'grid-cols-[minmax(0,5rem)_minmax(0,1fr)_4.75rem] sm:grid-cols-[110px_minmax(0,1fr)_88px]',
          disabled && 'opacity-50'
        )}
      >
        {labelTag ? (
          <div className="min-w-0">
            <label id={labelId} htmlFor={inputId} className={cn('block text-row', isInvalid && 'text-negative')}>
              {label}
            </label>
            {labelTag}
          </div>
        ) : (
          <label id={labelId} htmlFor={inputId} className={cn('min-w-0 text-row', isInvalid && 'text-negative')}>
            {label}
          </label>
        )}
        <Slider
          value={[Math.min(value, max)]}
          onValueChange={([next]: number[]) => commitNumber(next)}
          min={min}
          max={max}
          step={step}
          disabled={disabled}
          aria-label={label}
          aria-describedby={error ? errorId : undefined}
          aria-invalid={isInvalid ? true : undefined}
        />
        <div
          className={cn(
            '-mr-[7px] flex h-[23px] min-w-0 items-center rounded-md border bg-transparent px-1.5 font-mono text-row font-semibold',
            'focus-within:ring-1',
            isInvalid
              ? 'border-destructive focus-within:border-destructive focus-within:ring-destructive'
              : 'border-transparent hover:border-ink/50 focus-within:border-ink focus-within:ring-ink',
            disabled && 'cursor-not-allowed'
          )}
        >
          <input
            id={inputId}
            type="text"
            inputMode="decimal"
            value={shown}
            disabled={disabled}
            aria-invalid={isInvalid ? true : undefined}
            aria-describedby={error ? errorId : undefined}
            onChange={(e) => setDraft(e.target.value)}
            onBlur={commitDraft}
            onKeyDown={(e) => {
              if (e.key === 'Enter') commitDraft();
              if (e.key === 'Escape') setDraft(null);
            }}
            className="h-full w-full min-w-0 rounded-none border-0 bg-transparent p-0 text-right font-mono text-row font-semibold focus:border-0 focus:shadow-none focus:outline-hidden focus:ring-0 disabled:cursor-not-allowed"
          />
        </div>
        {action}
      </div>
      {error && (
        <p id={errorId} className="mt-1 text-chip text-negative">
          {error}
        </p>
      )}
    </div>
  );
}

export default SliderRow;
