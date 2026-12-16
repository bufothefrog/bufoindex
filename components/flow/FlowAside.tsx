'use client';

import React, { useId, useState } from 'react';
import { cn } from '@/lib/utils';

export interface FlowAsideProps {
  title: string;
  children: React.ReactNode;
  /** The title's heading level (default 3, as a FlowStep's). */
  headingLevel?: 2 | 3 | 4;
  /** Open on first render (default closed). */
  defaultOpen?: boolean;
  className?: string;
}

const HEADINGS = { 2: 'h2', 3: 'h3', 4: 'h4' } as const;

/**
 * A card beside a guided flow rather than in it: a hairline border with no
 * badge, wire or hard shadow, for settings and tools that are not a step
 * of the answer. Closed until its title row is pressed; it opens in place.
 */
export function FlowAside({ title, children, headingLevel = 3, defaultOpen = false, className }: FlowAsideProps) {
  const [open, setOpen] = useState(defaultOpen);
  const panelId = useId();
  const Heading = HEADINGS[headingLevel];
  return (
    <section aria-label={title} className={cn('min-w-0 rounded-lg border border-border bg-background text-foreground', className)}>
      <Heading className="m-0 text-step font-semibold">
        <button
          type="button"
          aria-expanded={open}
          aria-controls={open ? panelId : undefined}
          onClick={() => setOpen(!open)}
          className="flex w-full items-center justify-between gap-3 rounded-lg px-5 py-3.5 text-left hover:bg-muted/50 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-hidden"
        >
          <span className="min-w-0">{title}</span>
          <span aria-hidden="true" className="font-mono text-math text-muted-foreground">
            {open ? '-' : '+'}
          </span>
        </button>
      </Heading>
      {open && (
        <div id={panelId} className="panel-open px-5 pb-[18px]">
          {children}
        </div>
      )}
    </section>
  );
}

export default FlowAside;
