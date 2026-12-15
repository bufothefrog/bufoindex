import React from 'react';
import { CopyPill, FlowStep, InfoPeek, MathPanel, RollingText, UpdatingDots, type MathLine } from '@/components/flow';
import type { ResultHeadline, ScenarioRow } from '@/lib/calculators/retirement/traceLines';
import type { StageProps } from './GoalStep';

export interface ResultStepProps extends StageProps {
  /** "Does it last to 90?" */
  title: string;
  headline: ResultHeadline;
  scenarios: readonly ScenarioRow[];
  /** The result as plain text, for Copy. */
  copyText: string;
  mathLines: readonly MathLine[];
  showMath: boolean;
  /** A newer run is on its way; the figures shown are the last ones. */
  updating: boolean;
}

/** Stage 5, the yellow result: how many runs still have money at the end, then one row per alternative. */
export default function ResultStep({ title, headline, scenarios, copyText, mathLines, showMath, updating, ...stage }: ResultStepProps) {
  const right = (
    <span className="flex items-center gap-2.5">
      <span role="status" className="font-mono text-chip text-highlight-foreground/80">
        {updating && <UpdatingDots />}
      </span>
      <CopyPill text={copyText} />
    </span>
  );
  return (
    <FlowStep number={5} title={title} variant="result" right={right} {...stage}>
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-baseline gap-2.5 border-t border-highlight-foreground/20 py-[9px]">
        <div className="min-w-0">
          <div className="flex items-center font-mono text-tile leading-[1.1] font-semibold tracking-[-0.03em] sm:text-trade-sm">
            <span className="min-w-0 break-words">
              <RollingText text={headline.count} />
            </span>
            {!showMath && <InfoPeek label={`Show the math for ${headline.count}`} lines={mathLines} side="right" />}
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
                  {!showMath && <InfoPeek label={`Show the math for ${row.label}`} lines={row.lines} />}
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}
      <MathPanel open={showMath} lines={mathLines} />
    </FlowStep>
  );
}
