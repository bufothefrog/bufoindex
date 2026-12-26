import type { Route } from 'next';
import React from 'react';
import { FlowStep, InfoPeek, PillLink, Row } from '@/components/flow';
import { calculatorHref } from '@/lib/calculators/registry';
import type { ChoreRow } from '@/lib/calculators/priorities/traceLines';
import type { StageProps } from './stage';

export interface CanWaitStepProps extends StageProps {
  rows: readonly ChoreRow[];
}

/** Step 6: the portfolio chores sized on the balance, so they can be set beside the levers, and the tools for them. */
export default function CanWaitStep({ rows, ...stage }: CanWaitStepProps) {
  return (
    <FlowStep number={7} title="Can wait" {...stage}>
      {rows.map((row) => (
        <Row key={row.id} label={<span className="text-muted-foreground">{row.label}</span>}>
          {row.figure}
          <InfoPeek label={`Show the math for ${row.label}`} lines={row.lines} />
        </Row>
      ))}
      <div className="flex flex-wrap justify-end gap-2 border-t border-border pt-2.5">
        <PillLink href={calculatorHref('portfolio') as Route}>Rebalancer</PillLink>
        <PillLink href={calculatorHref('leverage') as Route}>Leverage</PillLink>
      </div>
    </FlowStep>
  );
}
