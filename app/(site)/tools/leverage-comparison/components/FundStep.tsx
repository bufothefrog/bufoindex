import React from 'react';
import { FlowStep, InfoPeek, MathPanel, Row, type MathLine } from '@/components/flow';
import { ChoiceChips } from '@/components/fields/FlowFields';
import { LEVERAGE_RATIO } from '@/lib/calculators/leverage/fields';
import { ratioChipLabels } from '@/lib/calculators/leverage/pageText';
import type { DragRows } from '@/lib/calculators/leverage/traceLines';
import type { Get, Write } from '@/lib/fields/types';

export interface FundStepProps {
  get: Get;
  write: (writes: Write[]) => void;
  /** "The 2x fund". */
  title: string;
  /** The yearly costs from the trace; null before the first run. */
  drag: DragRows | null;
  mathLines: readonly MathLine[] | null;
  showMath: boolean;
}

/** Step 2: the ratio as chips, then what the fund costs a year and their total under an ink rule. */
export default function FundStep({ get, write, title, drag, mathLines, showMath }: FundStepProps) {
  return (
    <FlowStep number={2} title={title}>
      <div className="mt-0.5 mb-2">
        <ChoiceChips spec={LEVERAGE_RATIO} get={get} write={write} label="Leverage" labels={ratioChipLabels(get)} />
      </div>
      {drag && (
        <>
          {drag.rows.map((row) => (
            <Row key={row.id} label={row.label} className="py-2 text-row">
              {row.value}
              {!showMath && row.lines.length > 0 && <InfoPeek label={`Show the math for ${row.label}`} lines={row.lines} />}
            </Row>
          ))}
          <Row label={drag.total.label} className="border-t-2 border-ink py-2 text-row font-semibold">
            {drag.total.value}
          </Row>
        </>
      )}
      {mathLines && <MathPanel open={showMath} lines={mathLines} />}
    </FlowStep>
  );
}
