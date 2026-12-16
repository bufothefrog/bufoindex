import React from 'react';
import { FlowStep, InfoPeek } from '@/components/flow';
import { labelled, type GapRow } from '@/lib/calculators/portfolio/traceLines';
import { cn } from '@/lib/utils';
import { Row } from '@/components/flow';

export interface ShortfallStepProps {
  rows: readonly GapRow[];
}

/** Step 4: each class over or short of its target, from the trace. */
export default function ShortfallStep({ rows }: ShortfallStepProps) {
  return (
    <FlowStep number={4} title="Shortfall by class" math={rows.flatMap((row) => labelled(row.label, row.lines))}>
      {rows.map((row) => (
        <Row key={row.assetClass} label={row.label}>
          <span className={cn(row.status === 'over' && 'text-warning', row.status === 'none' && 'text-muted-foreground')}>
            {row.text}
          </span>
          <InfoPeek label={`Show the math for ${row.label}`} lines={row.lines} />
        </Row>
      ))}
    </FlowStep>
  );
}
