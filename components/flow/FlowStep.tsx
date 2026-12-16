import React, { useEffect, useId, useRef } from 'react';
import { cn } from '@/lib/utils';
import { InfoPeek } from './InfoPeek';
import type { MathLine } from './MathLines';

export type FlowStepVariant = 'default' | 'selected' | 'result';

export interface FlowStepProps {
  /** The number in the badge. */
  number: number | string;
  title: React.ReactNode;
  /** Right side of the header, e.g. an Edit link; it wraps under the title when the two do not fit. */
  right?: React.ReactNode;
  /** The step's math, behind an "i" beside the title; leave out (or null) for a step without math. */
  math?: readonly MathLine[] | null;
  /** What the "i" is named after, "Show the math for <mathLabel>"; defaults to a string title. */
  mathLabel?: string;
  /** result fills the step yellow with ink text in both themes. */
  variant?: FlowStepVariant;
  /** The title's heading level (default 3). */
  headingLevel?: 2 | 3 | 4;
  children?: React.ReactNode;
  className?: string;
  /** Just revealed (a guided flow's Next): it fades and slides in. */
  appear?: boolean;
  /** Moves focus to the title once mounted, then calls onFocused. */
  focusOnMount?: boolean;
  onFocused?: () => void;
}

const HEADINGS = { 2: 'h2', 3: 'h3', 4: 'h4' } as const;

/**
 * One step of a Flow: an <li> with a 2px ink border and the hard shadow.
 * The result variant scopes its body to the light theme so muted text and
 * links stay readable on the yellow fill in dark mode too; secondary text
 * becomes ink at 80% because the grey is only 4.2:1 on the yellow.
 */
export function FlowStep({
  number,
  title,
  right,
  math,
  mathLabel,
  variant = 'default',
  headingLevel = 3,
  children,
  className,
  appear = false,
  focusOnMount = false,
  onFocused,
}: FlowStepProps) {
  const titleId = useId();
  const headingRef = useRef<HTMLHeadingElement>(null);
  // The callback can change identity every render; only the mount should focus.
  const focused = useRef(onFocused);
  useEffect(() => {
    focused.current = onFocused;
  });
  useEffect(() => {
    if (!focusOnMount) return;
    headingRef.current?.focus();
    focused.current?.();
  }, [focusOnMount]);
  const Heading = HEADINGS[headingLevel];
  const isResult = variant === 'result';
  const peekName = mathLabel ?? (typeof title === 'string' ? title : 'this step');

  return (
    <li
      aria-labelledby={titleId}
      aria-current={variant === 'selected' ? 'step' : undefined}
      data-variant={variant}
      className={cn(
        'min-w-0 rounded-lg border-2 border-ink px-5 py-[18px] shadow-hard',
        isResult ? 'bg-highlight text-highlight-foreground' : 'bg-background text-foreground',
        variant === 'selected' && 'ring-4 ring-highlight',
        appear && 'panel-open',
        className
      )}
    >
      <div className={cn(isResult && 'light [&_.text-muted-foreground]:text-highlight-foreground/80')}>
        <div className="mb-3 flex flex-wrap items-center justify-between gap-x-2.5 gap-y-1">
          <div className="flex min-w-0 items-center">
            <Heading
              id={titleId}
              ref={headingRef}
              tabIndex={focusOnMount || appear ? -1 : undefined}
              className="flex min-w-0 items-center gap-2.5 text-step font-semibold focus:outline-hidden"
            >
              <span
                aria-hidden="true"
                className={cn(
                  'inline-flex h-[22px] w-[22px] flex-none items-center justify-center rounded-full font-mono text-badge font-semibold',
                  // An ink badge with yellow digits; on the dark page ink is light, so the colors swap.
                  isResult
                    ? 'bg-highlight-foreground text-highlight'
                    : 'bg-ink text-highlight dark:bg-highlight dark:text-highlight-foreground'
                )}
              >
                {number}
              </span>
              <span className="min-w-0">{title}</span>
            </Heading>
            {math && math.length > 0 && <InfoPeek label={`Show the math for ${peekName}`} lines={math} />}
          </div>
          {right && <div className="min-w-0">{right}</div>}
        </div>
        {children}
      </div>
    </li>
  );
}

export default FlowStep;
