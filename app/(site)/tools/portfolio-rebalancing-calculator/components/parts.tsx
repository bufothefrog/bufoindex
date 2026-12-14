import React from 'react';
import { cn } from '@/lib/utils';

const FOCUS = 'focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 ring-offset-background';

export interface ChipProps {
  /** On/off chips say their state with aria-pressed; leave it out on a chip that switches between two values. */
  pressed?: boolean;
  onClick: () => void;
  /** Describes what a tap does, for a chip that switches between two values. */
  'aria-describedby'?: string;
  /** Fills the chip in ink (the selected preset); setting chips stay outlined and say their state. */
  filled?: boolean;
  children: React.ReactNode;
}

/** A rounded toggle button with a 1.5px ink edge. */
export function Chip({ pressed, onClick, filled = false, children, ...aria }: ChipProps) {
  return (
    <button
      type="button"
      aria-pressed={pressed}
      onClick={onClick}
      {...aria}
      className={cn(
        'rounded-full border-[1.5px] border-ink px-2.5 py-[3px] text-chip font-medium',
        filled ? 'bg-ink text-background' : 'bg-transparent text-foreground hover:bg-muted',
        FOCUS
      )}
    >
      {children}
    </button>
  );
}

export interface PillProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  children: React.ReactNode;
  ref?: React.Ref<HTMLButtonElement>;
}

/** The small outlined button on a step header (Edit, Copy, Open). */
export function Pill({ children, className, ...props }: PillProps) {
  return (
    <button
      type="button"
      {...props}
      className={cn(
        'rounded-full border border-ink px-2.5 py-[3px] text-chip text-muted-foreground hover:text-foreground',
        FOCUS,
        className
      )}
    >
      {children}
    </button>
  );
}

export interface RowProps {
  label: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}

/** A step row: a label and a mono figure, a hairline above. */
export function Row({ label, children, className }: RowProps) {
  return (
    <div className={cn('flex items-baseline justify-between gap-3 border-t border-border py-[9px]', className)}>
      <span className="min-w-0">{label}</span>
      <span className="flex min-w-0 items-center text-right font-mono">{children}</span>
    </div>
  );
}

export interface AccountHeadingProps {
  name: string;
  /** The tax type, "tax-free". */
  tag: string;
  /** On the yellow result step the tag is drawn in ink. */
  onResult?: boolean;
}

/** An account's name with its tax type in a small outlined tag. */
export function AccountHeading({ name, tag, onResult = false }: AccountHeadingProps) {
  return (
    <div className="flex items-center gap-2 pt-3.5 pb-[7px] text-math leading-normal font-semibold">
      <span className="min-w-0">{name}</span>
      <span
        className={cn(
          'rounded-sm border px-1.5 py-px font-mono text-badge leading-normal font-medium',
          onResult ? 'border-highlight-foreground text-highlight-foreground' : 'border-muted-foreground text-muted-foreground'
        )}
      >
        {tag}
      </span>
    </div>
  );
}

/** The edit fields' look: 2px ink edge, 10px radius, 32px high, no shadow. */
export const FIELD =
  'h-8 rounded-lg border-2 border-ink bg-background text-row shadow-none hover:border-ink focus:border-ink focus:ring-1 focus:ring-ink focus-visible:ring-1 focus-visible:ring-ink focus-visible:ring-offset-0';

export interface TextButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  children: React.ReactNode;
}

/** A muted text button, 32px high (Remove, Done, Auto $500). */
export function TextButton({ children, className, ...props }: TextButtonProps) {
  return (
    <button
      type="button"
      {...props}
      className={cn(
        'inline-flex min-h-8 items-center rounded-sm px-1 text-math leading-normal text-muted-foreground hover:text-foreground',
        FOCUS,
        className
      )}
    >
      {children}
    </button>
  );
}

/** The muted "+ Add ..." link at the bottom of a step (13px, 9px above, no underline). */
export function AddLink({ children, className, ...props }: TextButtonProps) {
  return (
    <button
      type="button"
      {...props}
      className={cn(
        'block min-h-8 rounded-sm pt-[9px] text-left text-math leading-normal text-muted-foreground hover:text-foreground',
        FOCUS,
        className
      )}
    >
      {children}
    </button>
  );
}
