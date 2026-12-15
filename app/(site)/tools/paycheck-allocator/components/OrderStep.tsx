import React from 'react';
import { FlowStep, InfoPeek, MathPanel, Row, type MathLine } from '@/components/flow';
import type { OrderRow, RowTag } from '@/lib/calculators/paycheck/traceLines';
import { cn } from '@/lib/utils';

export interface OrderStepProps {
  rows: readonly OrderRow[];
  mathLines: readonly MathLine[];
  showMath: boolean;
}

/** Short: yellow fill and ink edge. Open: ink edge. None, Full and Note: hairline edge, muted text. */
const TAG_LOOK: Readonly<Record<RowTag, string>> = {
  short: 'border-ink bg-highlight text-highlight-foreground',
  open: 'border-ink text-foreground',
  none: 'border-border text-muted-foreground',
  full: 'border-border text-muted-foreground',
  note: 'border-border text-muted-foreground',
};

/** A row's status in a small mono tag. */
export function StatusTag({ tag, text }: { tag: RowTag; text: string }) {
  return (
    <span
      className={cn(
        'mr-2.5 inline-block min-w-11 rounded-[4px] border-[1.5px] px-1.5 py-px text-center align-[1px] font-mono text-badge leading-[1.3] font-semibold tracking-[0.05em] uppercase',
        TAG_LOOK[tag]
      )}
    >
      {text}
    </span>
  );
}

/** Step 4: the order of operations, each step's status, its amount and the math behind it. */
export default function OrderStep({ rows, mathLines, showMath }: OrderStepProps) {
  return (
    <FlowStep number={4} title="In order">
      {rows.map((row) => (
        <Row
          key={row.id}
          label={
            <>
              <StatusTag tag={row.tag} text={row.tagText} />
              {row.label}
            </>
          }
        >
          {row.figure}
          {row.figure !== null && !showMath && <InfoPeek label={`Show the math for ${row.label}`} lines={row.lines} />}
        </Row>
      ))}
      <MathPanel open={showMath} lines={mathLines} />
    </FlowStep>
  );
}
