'use client';

import React, { useEffect, useRef, useState } from 'react';
import type { Route } from 'next';
import Link from 'next/link';
import { cn } from '@/lib/utils';

/**
 * The small controls the flow pages share: chips, the header pill and its
 * Copy variant, rows, account headings, the edit fields' look, muted text
 * buttons and the horizontal bar. Each takes what to show as props.
 */

const FOCUS = 'focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 ring-offset-background';

export interface ChipProps {
  /** On/off chips say their state with aria-pressed; leave it out on a chip that switches between two values. */
  pressed?: boolean;
  onClick: () => void;
  /** Describes what a tap does, for a chip that switches between two values. */
  'aria-describedby'?: string;
  /** Fills the chip in ink (the selected preset); setting chips stay outlined and say their state. */
  filled?: boolean;
  /** A chip that opens a panel says so. */
  'aria-expanded'?: boolean;
  'aria-controls'?: string;
  'aria-label'?: string;
  id?: string;
  children: React.ReactNode;
}

const CHIP = 'press-shrink rounded-full border-[1.5px] border-ink px-2.5 py-[3px] text-chip font-medium';
const CHIP_OUTLINED = 'bg-transparent text-foreground hover:bg-muted';

/** A rounded toggle button with a 1.5px ink edge. */
export function Chip({ pressed, onClick, filled = false, children, ...aria }: ChipProps) {
  return (
    <button
      type="button"
      aria-pressed={pressed}
      onClick={onClick}
      {...aria}
      className={cn(CHIP, filled ? 'bg-ink text-background' : CHIP_OUTLINED, FOCUS)}
    >
      {children}
    </button>
  );
}

export interface ChipLinkProps {
  /** An in-page anchor ("#core"). */
  href: `#${string}`;
  children: React.ReactNode;
}

/** A chip drawn as a link that jumps to a section of the same page. */
export function ChipLink({ href, children }: ChipLinkProps) {
  return (
    <a href={href} className={cn('inline-block', CHIP, CHIP_OUTLINED, FOCUS)}>
      {children}
    </a>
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
        'press-shrink rounded-full border border-ink px-2.5 py-[3px] text-chip text-muted-foreground hover:text-foreground',
        FOCUS,
        className
      )}
    >
      {children}
    </button>
  );
}

export interface PillLinkProps {
  href: Route;
  children: React.ReactNode;
  className?: string;
  'aria-label'?: string;
}

/** The header pill as a link to another page (Open). */
export function PillLink({ href, children, className, ...aria }: PillLinkProps) {
  return (
    <Link
      href={href}
      {...aria}
      className={cn(
        'press-shrink inline-block rounded-full border border-ink px-2.5 py-[3px] text-chip text-muted-foreground hover:text-foreground',
        FOCUS,
        className
      )}
    >
      {children}
    </Link>
  );
}

type CopyState = 'idle' | 'copied' | 'failed';

const COPY_LABEL: Record<CopyState, string> = { idle: 'Copy', copied: 'Copied', failed: 'Copy failed' };

export interface CopyPillProps {
  /** The text put on the clipboard. */
  text: string;
  className?: string;
}

/** The header pill that copies a step's text and says Copied (or Copy failed) for two seconds. */
export function CopyPill({ text, className }: CopyPillProps) {
  const [copy, setCopy] = useState<CopyState>('idle');
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => {
    if (timer.current) clearTimeout(timer.current);
  }, []);

  const onCopy = async () => {
    let next: CopyState = 'copied';
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      next = 'failed';
    }
    setCopy(next);
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => setCopy('idle'), 2000);
  };

  return (
    <Pill onClick={onCopy} aria-live="polite" className={className}>
      {COPY_LABEL[copy]}
    </Pill>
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
        'press-dip inline-flex min-h-8 items-center rounded-sm px-1 text-math leading-normal text-muted-foreground hover:text-foreground',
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
        'press-dip block min-h-8 rounded-sm pt-[9px] text-left text-math leading-normal text-muted-foreground hover:text-foreground',
        FOCUS,
        className
      )}
    >
      {children}
    </button>
  );
}

function percentWidth(fraction: number): string {
  return `${Math.min(100, Math.max(0, fraction * 100))}%`;
}

export interface BarProps {
  /** The filled share, 0..1. */
  fraction: number;
  /** A target tick at this share, 0..1; none when left out or 0. */
  marker?: number;
  /** The bar's accessible name; it is an image. */
  label: string;
  className?: string;
}

/** An 8px bar: an ink fill on a hairline track, with an optional target tick. */
export function Bar({ fraction, marker, label, className }: BarProps) {
  return (
    <div role="img" aria-label={label} className={cn('relative h-2 rounded-[3px] bg-border', className)}>
      <span className="absolute inset-y-0 left-0 rounded-[3px] bg-ink" style={{ width: percentWidth(fraction) }} />
      {marker !== undefined && marker > 0 && (
        <span className="absolute -top-1 -bottom-1 border-l-2 border-ink" style={{ left: percentWidth(marker) }} />
      )}
    </div>
  );
}
