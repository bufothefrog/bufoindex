import React from 'react';
import { CopyPill, FlowStep, InfoPeek, MathPanel, RollingText, type MathLine } from '@/components/flow';
import type { ResultLine } from '@/lib/calculators/paycheck/traceLines';

export interface PlanStepProps {
  lines: readonly ResultLine[];
  /** "$0 left". */
  left: string;
  /** The plan as plain text, for Copy. */
  copyText: string;
  mathLines: readonly MathLine[];
  showMath: boolean;
}

/** Step 5, the yellow result: one line per allocation in the engine's order, then what is left. */
export default function PlanStep({ lines, left, copyText, mathLines, showMath }: PlanStepProps) {
  return (
    <FlowStep number={5} title="Do this each paycheck" variant="result" right={<CopyPill text={copyText} />}>
      {lines.length === 0 ? (
        <p className="text-row">Nothing to place.</p>
      ) : (
        <>
          <ul className="m-0 list-none p-0">
            {lines.map((line) => {
              const head = line.change ? `${line.title} ${line.change}` : line.title;
              return (
                <li
                  key={line.id}
                  className="grid grid-cols-[minmax(0,1fr)_auto] items-baseline gap-2.5 border-t border-highlight-foreground/20 py-[9px]"
                >
                  <div className="min-w-0">
                    <div className="flex items-center font-mono text-tile leading-[1.1] font-semibold tracking-[-0.03em] sm:text-trade-sm">
                      <span className="min-w-0 break-words">
                        <RollingText text={head} />
                      </span>
                      {!showMath && <InfoPeek label={`Show the math for ${head}`} lines={line.lines} side="right" />}
                    </div>
                    {line.detail && <div className="pt-[3px] font-mono text-math leading-normal font-medium">{line.detail}</div>}
                  </div>
                  <span className="text-right font-mono">
                    <RollingText text={line.amount} />
                  </span>
                </li>
              );
            })}
          </ul>
          <p className="pt-1.5 pb-0.5 text-right font-mono text-math leading-normal font-medium">{left}</p>
        </>
      )}
      <MathPanel open={showMath} lines={mathLines} />
    </FlowStep>
  );
}
