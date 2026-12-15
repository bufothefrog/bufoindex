'use client';

import React, { useCallback, useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import { cn } from '@/lib/utils';
import { MathLines, type MathLine } from './MathLines';

export interface InfoPeekProps {
  /** The button's accessible name, e.g. "Show the math for VXUS x5". */
  label: string;
  lines: readonly MathLine[];
  /** Extra content under the lines, e.g. a link to all the math. */
  footer?: React.ReactNode;
  /**
   * Where the popover opens: below the button (default), or to its right with
   * the arrow on its left edge; right falls back to below when it would leave
   * the viewport.
   */
  side?: 'below' | 'right';
  /** Controlled open state; leave out to let the peek keep its own. */
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  className?: string;
}

/** Gap kept between the popover and the viewport edge, in px. */
const EDGE = 8;
/** The "i" button is 18px wide; the arrow points at its centre. */
const BUTTON_CENTRE = 9;
const ARROW_HALF = 6;
/** Gap between the button and a popover opened to its right, in px. */
const SIDE_GAP = 12;
/** The arrow's top inside a right-side popover; the popover rises so the arrow meets the button's centre. */
const SIDE_ARROW_TOP = 16;

/**
 * An "i" button that opens a small popover of math lines. It closes on
 * Escape (focus returns to the button) and on a click or tap outside, and
 * slides sideways so it never leaves the viewport.
 */
export function InfoPeek({
  label,
  lines,
  footer,
  side = 'below',
  open: openProp,
  onOpenChange,
  className,
}: InfoPeekProps) {
  const [ownOpen, setOwnOpen] = useState(false);
  const open = openProp ?? ownOpen;
  const popoverId = useId();
  const wrapperRef = useRef<HTMLSpanElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const popoverRef = useRef<HTMLDivElement>(null);
  const [shift, setShift] = useState(0);
  const [placedRight, setPlacedRight] = useState(side === 'right');

  const setOpen = useCallback(
    (next: boolean) => {
      if (openProp === undefined) setOwnOpen(next);
      onOpenChange?.(next);
    },
    [openProp, onOpenChange]
  );

  const place = useCallback(() => {
    const button = buttonRef.current;
    const popover = popoverRef.current;
    if (!button || !popover) return;
    const { left, right } = button.getBoundingClientRect();
    const width = popover.offsetWidth;
    const viewport = document.documentElement.clientWidth;
    const fitsRight = side === 'right' && right + SIDE_GAP + width <= viewport - EDGE;
    setPlacedRight(fitsRight);
    if (fitsRight) {
      setShift(0);
      return;
    }
    let next = 0;
    if (left + width > viewport - EDGE) next = viewport - EDGE - (left + width);
    if (left + next < EDGE) next = EDGE - left;
    setShift(next);
  }, [side]);

  useLayoutEffect(() => {
    if (open) place();
  }, [open, place]);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: PointerEvent) => {
      if (!wrapperRef.current?.contains(event.target as Node)) setOpen(false);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      setOpen(false);
      buttonRef.current?.focus();
    };
    document.addEventListener('pointerdown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    window.addEventListener('resize', place);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('resize', place);
    };
  }, [open, setOpen, place]);

  return (
    <span ref={wrapperRef} className={cn('relative ml-2 inline-flex align-middle', className)}>
      <button
        ref={buttonRef}
        type="button"
        aria-label={label}
        aria-expanded={open}
        aria-controls={popoverId}
        onClick={() => setOpen(!open)}
        className={cn(
          'press-shrink inline-flex h-[18px] w-[18px] items-center justify-center rounded-full border-[1.5px] border-ink p-0 font-mono text-badge font-semibold',
          'focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 ring-offset-background',
          open ? 'bg-ink text-background' : 'bg-transparent text-muted-foreground'
        )}
      >
        <span aria-hidden="true">i</span>
      </button>
      <div
        ref={popoverRef}
        id={popoverId}
        role="dialog"
        aria-label={label}
        hidden={!open}
        data-side={placedRight ? 'right' : 'below'}
        style={
          placedRight
            ? { left: BUTTON_CENTRE * 2 + SIDE_GAP, top: BUTTON_CENTRE - SIDE_ARROW_TOP - ARROW_HALF }
            : { left: shift }
        }
        className={cn(
          'panel-open absolute z-30 w-max max-w-[calc(100vw-1rem)] rounded-xl bg-ink px-3.5 py-3 text-left font-mono text-chip font-normal leading-[1.8] tracking-normal text-background shadow-lg sm:text-math',
          !placedRight && 'top-full mt-2.5'
        )}
      >
        <span
          aria-hidden="true"
          style={
            placedRight
              ? { left: -ARROW_HALF, top: SIDE_ARROW_TOP }
              : { left: BUTTON_CENTRE - ARROW_HALF - shift }
          }
          className={cn('absolute h-3 w-3 rotate-45 bg-ink', !placedRight && '-top-1.5')}
        />
        {/* Lines render only while open, so a closed peek adds no text to the page. */}
        {open && (
          <div className="relative max-h-[min(60vh,32rem)] overflow-auto overscroll-contain">
            <MathLines lines={lines} appearance="peek" />
            {footer && <div className="mt-1">{footer}</div>}
          </div>
        )}
      </div>
    </span>
  );
}

export default InfoPeek;
