import React from 'react';
import { cn } from '@/lib/utils';

export interface ShowMathToggleProps {
  checked: boolean;
  onCheckedChange: (checked: boolean) => void;
  /** The visible label, which is also the switch's accessible name. */
  label?: string;
  /** Space-separated ids of the panels the switch shows. */
  'aria-controls'?: string;
  disabled?: boolean;
  className?: string;
}

/** The Show math switch: a controlled role="switch" button with its label inside it. */
export function ShowMathToggle({
  checked,
  onCheckedChange,
  label = 'Show math',
  'aria-controls': ariaControls,
  disabled = false,
  className,
}: ShowMathToggleProps) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-controls={ariaControls}
      disabled={disabled}
      onClick={() => onCheckedChange(!checked)}
      className={cn(
        'inline-flex items-center gap-2 rounded-md px-1 py-1 text-math font-semibold text-foreground',
        'focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 ring-offset-background',
        'disabled:cursor-not-allowed disabled:opacity-50',
        className
      )}
    >
      {label}
      <span
        aria-hidden="true"
        className={cn(
          'relative inline-block h-5 w-[34px] flex-none rounded-full border-2 border-ink transition-colors motion-reduce:transition-none',
          checked ? 'bg-ink' : 'bg-background'
        )}
      >
        <span
          className={cn(
            'absolute top-[2px] h-3 w-3 rounded-full transition-[left] motion-reduce:transition-none',
            checked ? 'left-[16px] bg-background' : 'left-[2px] bg-ink'
          )}
        />
      </span>
    </button>
  );
}

export default ShowMathToggle;
