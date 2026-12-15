import React from 'react';
import { Bar, FlowStep, InfoPeek, MathPanel, type MathLine } from '@/components/flow';
import type { BalanceBar } from '@/lib/calculators/retirement/traceLines';
import { cn } from '@/lib/utils';
import type { StageProps } from './GoalStep';

export interface AtRetirementStepProps extends StageProps {
  /** "At 65". */
  title: string;
  bars: readonly BalanceBar[];
  /** "draws 3.8% a year". */
  drawRate: string;
  drawRateLines: readonly MathLine[];
  mathLines: readonly MathLine[];
  showMath: boolean;
}

/** Need and Have as two bars, Have in bold. */
export function BalanceBars({ bars }: { bars: readonly BalanceBar[] }) {
  return (
    <>
      {bars.map((bar) => (
        <div
          key={bar.label}
          className="grid grid-cols-[84px_minmax(0,1fr)_92px] items-center gap-3 py-[7px] sm:grid-cols-[110px_minmax(0,1fr)_110px]"
        >
          <span className="min-w-0 text-row">{bar.label}</span>
          <Bar fraction={bar.fraction} label={`${bar.label} ${bar.value}`} />
          <span className={cn('text-right font-mono text-math leading-normal', bar.label === 'Have' && 'font-semibold')}>{bar.value}</span>
        </div>
      ))}
    </>
  );
}

/** Stage 4: the balance the spending needs against the one the saving reaches, at the retirement age. */
export default function AtRetirementStep({ title, bars, drawRate, drawRateLines, mathLines, showMath, ...stage }: AtRetirementStepProps) {
  const right = (
    <span className="flex items-center font-mono text-math leading-normal">
      {drawRate}
      {!showMath && <InfoPeek label="Show the math for the draw rate" lines={drawRateLines} />}
    </span>
  );
  return (
    <FlowStep number={4} title={title} right={right} {...stage}>
      <BalanceBars bars={bars} />
      <MathPanel open={showMath} lines={mathLines} />
    </FlowStep>
  );
}
