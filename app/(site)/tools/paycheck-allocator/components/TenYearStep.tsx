import React from 'react';
import { Bar, FlowStep, InfoPeek, MathPanel, type MathLine } from '@/components/flow';
import type { TenYearRow } from '@/lib/calculators/paycheck/traceLines';
import { cn } from '@/lib/utils';

export interface TenYearStepProps {
  rows: readonly TenYearRow[];
  /** "+$424,794". */
  difference: string;
  mathLines: readonly MathLine[];
  showMath: boolean;
}

/** Step 6: today's split against this plan after ten years, as two bars. */
export default function TenYearStep({ rows, difference, mathLines, showMath }: TenYearStepProps) {
  const right = (
    <span className="flex items-center font-mono text-math leading-normal">
      {difference}
      {!showMath && <InfoPeek label="Show the math for the 10-year difference" lines={mathLines} />}
    </span>
  );
  return (
    <FlowStep number={6} title="In 10 years" right={right}>
      {rows.map((row) => (
        <div
          key={row.label}
          className="grid grid-cols-[84px_minmax(0,1fr)_92px] items-center gap-3 py-[7px] sm:grid-cols-[110px_minmax(0,1fr)_110px]"
        >
          <span className="min-w-0 text-row">{row.label}</span>
          <Bar fraction={row.fraction} label={`${row.label} ${row.value}`} />
          <span className={cn('text-right font-mono text-math leading-normal', row.label === 'This plan' && 'font-semibold')}>
            {row.value}
          </span>
        </div>
      ))}
      <MathPanel open={showMath} lines={mathLines} />
    </FlowStep>
  );
}
