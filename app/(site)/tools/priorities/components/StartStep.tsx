import type { Route } from 'next';
import React from 'react';
import { FlowStep, InfoPeek, PillLink, RollingText, UpdatingDots } from '@/components/flow';
import { calculatorHref, CALCULATORS } from '@/lib/calculators/registry';
import type { StartHere } from '@/lib/calculators/priorities/traceLines';
import type { StageProps } from './stage';

export interface StartStepProps extends StageProps {
  start: StartHere;
  updating: boolean;
}

/** Step 5, the highlighted answer: the first open lever, its size and the calculator that works on it. */
export default function StartStep({ start, updating, ...stage }: StartStepProps) {
  const right = (
    <span role="status" className="font-mono text-chip text-highlight-foreground/80">
      {updating && <UpdatingDots />}
    </span>
  );
  return (
    <FlowStep number={7} title="Start here" variant="result" right={right} {...stage}>
      <div className="border-t border-highlight-foreground/20 py-[9px]">
        <div className="text-step font-semibold">{start.title}</div>
        <div className="flex items-center pt-1 font-mono text-tile leading-[1.1] font-semibold tracking-[-0.03em] sm:text-trade-sm">
          <span className="min-w-0 break-words">
            <RollingText text={start.figure} />
          </span>
          <InfoPeek label={`Show the math for ${start.title}`} lines={start.lines} side="right" />
        </div>
        <div className="pt-[3px] font-mono text-math leading-normal font-medium">{start.caption}</div>
      </div>
      <div className="flex justify-end border-t border-highlight-foreground/20 pt-2.5">
        <PillLink href={calculatorHref(start.tool) as Route} className="text-highlight-foreground/80 hover:text-highlight-foreground">
          Open {CALCULATORS[start.tool].shortTitle}
        </PillLink>
      </div>
    </FlowStep>
  );
}
