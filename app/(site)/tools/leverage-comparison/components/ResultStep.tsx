import React from 'react';
import { CopyPill, FlowStep, InfoPeek, MathPanel, RollingText, UpdatingDots, type MathLine } from '@/components/flow';
import type { ResultHeadline, TypicalRow } from '@/lib/calculators/leverage/traceLines';

export interface ResultStepProps {
  /** "After 40 years". */
  title: string;
  headline: ResultHeadline;
  /** "Typical ending balance". */
  typicalHeading: string;
  typical: readonly TypicalRow[];
  /** The result as plain text, for Copy. */
  copyText: string;
  mathLines: readonly MathLine[];
  showMath: boolean;
  /** A newer run is on its way; the figures shown are the last ones. */
  updating: boolean;
}

const HAIRLINE = 'border-t border-highlight-foreground/20';

/** Step 3, the yellow result: in how many markets the leveraged fund ends behind, then the two typical ending balances. */
export default function ResultStep({ title, headline, typicalHeading, typical, copyText, mathLines, showMath, updating }: ResultStepProps) {
  const right = (
    <span className="flex items-center gap-2.5">
      <span role="status" className="font-mono text-chip text-highlight-foreground/80">
        {updating && <UpdatingDots />}
      </span>
      <CopyPill text={copyText} />
    </span>
  );
  return (
    <FlowStep number={3} title={title} variant="result" right={right}>
      <div className={`grid grid-cols-[minmax(0,1fr)_auto] items-baseline gap-2.5 py-[9px] ${HAIRLINE}`}>
        <div className="min-w-0">
          <div className="flex items-center font-mono text-tile leading-[1.1] font-semibold tracking-[-0.03em] sm:text-trade-sm">
            <span className="min-w-0 break-words">
              <RollingText text={headline.count} />
            </span>
            {!showMath && <InfoPeek label={`Show the math for ${headline.count}`} lines={headline.lines} side="right" />}
          </div>
          <div className="pt-[3px] font-mono text-math leading-normal font-medium">{headline.caption}</div>
        </div>
        <span className="text-right font-mono">
          <RollingText text={headline.percent} />
        </span>
      </div>
      <section aria-label={typicalHeading}>
        <h4 className={`mt-3.5 mb-0.5 pt-2.5 font-mono text-badge leading-normal font-semibold tracking-[0.05em] uppercase ${HAIRLINE}`}>
          {typicalHeading}
        </h4>
        <ul className="m-0 list-none p-0">
          {typical.map((row) => (
            <li key={row.id} className={`flex items-baseline justify-between gap-3 py-2 ${HAIRLINE}`}>
              <span className="min-w-0 text-row">{row.label}</span>
              <span className="flex flex-none items-center font-mono whitespace-nowrap">
                {row.value}
                {!showMath && <InfoPeek label={`Show the math for ${row.label}`} lines={row.lines} />}
              </span>
            </li>
          ))}
        </ul>
      </section>
      <MathPanel open={showMath} lines={mathLines} />
    </FlowStep>
  );
}
