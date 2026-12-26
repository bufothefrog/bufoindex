import React from 'react';
import { FlowStep, InfoPeek, Row } from '@/components/flow';
import type { LeverRow, LeverTag } from '@/lib/calculators/priorities/traceLines';
import { cn } from '@/lib/utils';
import type { StageProps } from './stage';

export interface LeversStepProps extends StageProps {
  rows: readonly LeverRow[];
}

/** Now: highlight fill and ink edge. Next: ink edge. Done: hairline edge, muted text. */
const TAG_LOOK: Readonly<Record<LeverTag, string>> = {
  now: 'border-ink bg-highlight text-highlight-foreground',
  next: 'border-ink text-foreground',
  done: 'border-border text-muted-foreground',
};

/** Step 4: the four levers in order, each with its tag, its size and the math behind it. */
export default function LeversStep({ rows, ...stage }: LeversStepProps) {
  return (
    <FlowStep number={6} title="In order" {...stage}>
      {rows.map((row) => (
        <Row
          key={row.id}
          label={
            <>
              <span
                className={cn(
                  'mr-2.5 inline-block min-w-11 rounded-[4px] border-[1.5px] px-1.5 py-px text-center align-[1px] font-mono text-badge leading-[1.3] font-semibold tracking-[0.05em] uppercase',
                  TAG_LOOK[row.tag]
                )}
              >
                {row.tagText}
              </span>
              <span className={row.tag === 'done' ? 'text-muted-foreground' : undefined}>{row.label}</span>
            </>
          }
        >
          {row.figure}
          <InfoPeek label={`Show the math for ${row.label}`} lines={row.lines} />
        </Row>
      ))}
    </FlowStep>
  );
}
