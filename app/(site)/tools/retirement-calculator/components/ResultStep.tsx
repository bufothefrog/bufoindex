import React from 'react';
import { FlowStep, InfoPeek, RollingText, UpdatingDots, type MathLine } from '@/components/flow';
import type { ResultHeadline, ScenarioRow } from '@/lib/calculators/retirement/traceLines';
import type { StageProps } from './GoalStep';

export interface ResultStepProps extends StageProps {
  /** "Does it last to 90?" */
  title: string;
  headline: ResultHeadline;
  scenarios: readonly ScenarioRow[];
  /** The headline's own math (the "i" beside the count). */
  headlineLines: readonly MathLine[];
  /** All of the step's math, the headline's and every What if's (the "i" beside the title). */
  mathLines: readonly MathLine[];
  /** A newer run is on its way; the figures shown are the last ones. */
  updating: boolean;
}

/** Stage 5, the yellow result: how many runs still have money at the end, then one row per alternative. */
export default function ResultStep({ title, headline, scenarios, headlineLines, mathLines, updating, ...stage }: ResultStepProps) {
  const right = (
    <span role="status" className="font-mono text-chip text-highlight-foreground/80">
      {updating && <UpdatingDots />}
    </span>
  );
  return (
    <FlowStep number={5} title={title} math={mathLines} variant="result" right={right} {...stage}>
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-baseline gap-2.5 border-t border-highlight-foreground/20 py-[9px]">
        <div className="min-w-0">
          <div className="flex items-center font-mono text-tile leading-[1.1] font-semibold tracking-[-0.03em] sm:text-trade-sm">
            <span className="min-w-0 break-words">
              <RollingText text={headline.count} />
            </span>
            <InfoPeek label={`Show the math for ${headline.count}`} lines={headlineLines} side="right" />
          </div>
          <div className="pt-[3px] font-mono text-math leading-normal font-medium">{headline.caption}</div>
        </div>
        <span className="text-right font-mono">
          <RollingText text={headline.percent} />
        </span>
      </div>
      {scenarios.length > 0 && (
        <section aria-label="What if">
          <h4 className="mt-3.5 mb-0.5 border-t border-highlight-foreground/20 pt-2.5 font-mono text-badge leading-normal font-semibold tracking-[0.05em] uppercase">
            What if
          </h4>
          <ul className="m-0 list-none p-0">
            {scenarios.map((row, index) => (
              <li
                key={row.id}
                className={`flex items-baseline justify-between gap-3 py-2 ${index > 0 ? 'border-t border-highlight-foreground/20' : ''}`}
              >
                <span className="min-w-0 text-row">{row.label}</span>
                <span className="flex flex-none items-center font-mono whitespace-nowrap">
                  {row.percent}
                  <InfoPeek label={`Show the math for ${row.label}`} lines={row.lines} />
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </FlowStep>
  );
}
