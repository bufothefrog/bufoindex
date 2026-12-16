'use client';

import React, { useState } from 'react';
import { FlowStep, MathLines, Pill } from '@/components/flow';
import type { MethodText } from '@/lib/calculators/leverage/traceLines';

export interface MethodStepProps {
  /** "How it is computed". */
  title: string;
  method: MethodText;
}

/** A short list under a small mono heading, one hairline row per item. */
function ShortList({ heading, items }: { heading: string; items: readonly string[] }) {
  return (
    <section aria-label={heading}>
      <h4 className="mt-4 mb-0.5 font-mono text-badge leading-normal font-semibold tracking-[0.05em] text-muted-foreground uppercase">
        {heading}
      </h4>
      <ul className="m-0 list-none p-0">
        {items.map((item) => (
          <li key={item} className="border-t border-border py-1.5 text-math sm:text-row">
            {item}
          </li>
        ))}
      </ul>
    </section>
  );
}

/** Step 7: closed behind Open; opened in place, the two risk sentences, the model with this run's numbers, what it leaves out and the defaults. */
export default function MethodStep({ title, method }: MethodStepProps) {
  const [open, setOpen] = useState(false);
  return (
    <FlowStep
      number={7}
      title={title}
      right={
        <Pill aria-expanded={open} onClick={() => setOpen(!open)}>
          {open ? 'Close' : 'Open'}
        </Pill>
      }
    >
      {open && (
        <div className="panel-open">
          <div className="space-y-1.5 border-t border-border pt-2.5 text-row">
            {method.risk.map((sentence) => (
              <p key={sentence} className="m-0">
                {sentence}
              </p>
            ))}
          </div>
          <div className="mt-3.5 overflow-x-auto border-t border-dashed border-ink pt-3 font-mono text-chip leading-[1.9] sm:text-math">
            <MathLines lines={method.lines} />
          </div>
          <ShortList heading="Not modeled" items={method.notModeled} />
          <ShortList heading="Default assumptions" items={method.defaults} />
        </div>
      )}
    </FlowStep>
  );
}
