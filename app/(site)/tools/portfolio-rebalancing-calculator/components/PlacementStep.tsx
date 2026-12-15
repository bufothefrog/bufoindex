'use client';

import React, { useId, useState } from 'react';
import { FlowStep } from '@/components/flow';
import type { PlacementSuggestionRow } from '@/lib/calculators/portfolio/placement';
import { taxTag } from '@/lib/calculators/portfolio/traceLines';
import { Pill, Row } from '@/components/flow';

export interface PlacementStepProps {
  suggestions: readonly PlacementSuggestionRow[];
}

/** Step 7: where each misplaced holding would sit by tax type; closed until opened. */
export default function PlacementStep({ suggestions }: PlacementStepProps) {
  const [open, setOpen] = useState(false);
  const bodyId = useId();
  return (
    <FlowStep
      number={7}
      title="Where to hold what"
      right={
        <Pill aria-expanded={open} aria-controls={bodyId} onClick={() => setOpen(!open)}>
          {open ? 'Close' : 'Open'}
        </Pill>
      }
    >
      <div id={bodyId} hidden={!open} className="panel-open">
        {suggestions.length === 0 ? (
          <p className="text-row text-muted-foreground">Every holding is in its preferred account type.</p>
        ) : (
          <ul className="m-0 list-none p-0">
            {suggestions.map((s) => (
              <li key={s.key}>
                <Row label={`${s.ticker || '?'} in ${s.accountName}`}>consider {taxTag(s.preferredAccount)}</Row>
                <p className="pb-2 text-chip text-muted-foreground">{s.reason}</p>
              </li>
            ))}
          </ul>
        )}
      </div>
    </FlowStep>
  );
}
