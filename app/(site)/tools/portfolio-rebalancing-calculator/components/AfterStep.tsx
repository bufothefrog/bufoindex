import React from 'react';
import { FlowStep, InfoPeek, MathPanel, type MathLine } from '@/components/flow';
import type { AfterRow } from '@/lib/calculators/portfolio/traceLines';

export interface AfterStepProps {
  rows: readonly AfterRow[];
  /** "off target 70.5% -> 2.2%". */
  drift: string;
  mathLines: readonly MathLine[];
  showMath: boolean;
}

function percentWidth(fraction: number): string {
  return `${Math.min(100, Math.max(0, fraction * 100))}%`;
}

/** Step 6: each class's share after the trades against its target. */
export default function AfterStep({ rows, drift, mathLines, showMath }: AfterStepProps) {
  return (
    <FlowStep number={6} title="After" right={<span className="font-mono text-math leading-normal">{drift}</span>}>
      {rows.map((row) => (
        <div key={row.assetClass} className="grid grid-cols-[56px_minmax(0,1fr)_128px] items-center gap-3 py-[7px]">
          <span className="min-w-0 font-mono text-math leading-normal">{row.label}</span>
          <div
            role="img"
            aria-label={`${row.label} ${row.share} after, target ${row.targetText}`}
            className="relative h-2 rounded-[3px] bg-border"
          >
            <span className="absolute inset-y-0 left-0 rounded-[3px] bg-ink" style={{ width: percentWidth(row.fraction) }} />
            {row.target > 0 && (
              <span className="absolute -top-1 -bottom-1 border-l-2 border-ink" style={{ left: percentWidth(row.target) }} />
            )}
          </div>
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
