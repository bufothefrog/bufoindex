import React from 'react';
import { Bar, FlowStep, type MathLine } from '@/components/flow';
import type { TenYearRow } from '@/lib/calculators/paycheck/traceLines';
import { cn } from '@/lib/utils';
import type { StageProps } from './PayStep';

export interface TenYearStepProps extends StageProps {
  rows: readonly TenYearRow[];
  /** "+$254,875". */
  difference: string;
  mathLines: readonly MathLine[];
}

/** What-if 1: today's split against this plan after ten years, as two bars. */
export default function TenYearStep({ rows, difference, mathLines, ...stage }: TenYearStepProps) {
  return (
    <FlowStep
      number="+1"
      title="In 10 years"
      math={mathLines}
      mathLabel="the 10-year difference"
      right={<span className="font-mono text-math leading-normal">{difference}</span>}
      {...stage}
    >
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
    </FlowStep>
  );
}
