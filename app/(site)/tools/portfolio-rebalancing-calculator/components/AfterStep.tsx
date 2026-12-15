import React from 'react';
import { Bar, FlowStep, InfoPeek, MathPanel, type MathLine } from '@/components/flow';
import type { AfterRow } from '@/lib/calculators/portfolio/traceLines';

export interface AfterStepProps {
  rows: readonly AfterRow[];
  /** "off target 70.5% -> 2.2%". */
  drift: string;
  mathLines: readonly MathLine[];
  showMath: boolean;
}

/** Step 6: each class's share after the trades against its target. */
export default function AfterStep({ rows, drift, mathLines, showMath }: AfterStepProps) {
  return (
    <FlowStep number={6} title="After" right={<span className="font-mono text-math leading-normal">{drift}</span>}>
      {rows.map((row) => (
        <div key={row.assetClass} className="grid grid-cols-[56px_minmax(0,1fr)_128px] items-center gap-3 py-[7px]">
          <span className="min-w-0 font-mono text-math leading-normal">{row.label}</span>
          <Bar fraction={row.fraction} marker={row.target} label={`${row.label} ${row.share} after, target ${row.targetText}`} />
          <span className="flex items-center justify-end font-mono text-math leading-normal whitespace-nowrap">
            {row.share}&nbsp;<span className="text-muted-foreground">/ {row.targetText}</span>
            {!showMath && <InfoPeek label={`Show the math for ${row.label} after`} lines={row.lines} />}
          </span>
        </div>
      ))}
      <MathPanel open={showMath} lines={mathLines} />
    </FlowStep>
  );
}
