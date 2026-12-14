import React, { useId } from 'react';
import { cn } from '@/lib/utils';

export interface CheckItItem {
  /** What the row checks, e.g. "Rule" or "Roth IRA limit". */
  label: string;
  /** The file, test or source shown in mono. */
  value: string;
  /** External link for the value: the code, the test or the source of a constant. */
  href?: string;
}

export interface CheckItProps {
  items: readonly CheckItItem[];
  title?: string;
  /** The title's heading level (default 3). */
  headingLevel?: 2 | 3 | 4;
  className?: string;
}

const HEADINGS = { 2: 'h2', 3: 'h3', 4: 'h4' } as const;

/** A compact list of where to check a result: code, tests and the sources of constants. */
export function CheckIt({ items, title = 'Check it', headingLevel = 3, className }: CheckItProps) {
  const titleId = useId();
  const Heading = HEADINGS[headingLevel];
  return (
    <section
      aria-labelledby={titleId}
      className={cn('min-w-0 rounded-lg border-2 border-ink bg-background px-4 py-4 text-foreground sm:px-5', className)}
    >
      <Heading id={titleId} className="mb-2 text-step font-semibold">
        {title}
      </Heading>
      <ul className="m-0 list-none p-0">
        {items.map((item) => (
          <li
            key={`${item.label}-${item.value}`}
            className="flex flex-wrap items-baseline justify-between gap-x-2.5 gap-y-0.5 border-t border-border py-2.5 text-row first:border-t-0"
          >
            <span className="flex-none">{item.label}</span>
            {item.href ? (
              <a
                href={item.href}
                target="_blank"
                rel="noopener noreferrer"
                className="ml-auto min-w-0 text-right font-mono [overflow-wrap:anywhere] text-math underline underline-offset-2 hover:no-underline focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring"
              >
                {item.value}{' '}
                <span className="sr-only">(opens in a new tab)</span>
              </a>
            ) : (
              <span className="ml-auto min-w-0 text-right font-mono text-math [overflow-wrap:anywhere]">{item.value}</span>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}

export default CheckIt;
