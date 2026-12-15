import React from 'react';
import { FlowStep, InfoPeek, MathPanel, Row, type MathLine } from '@/components/flow';
import type { MarketRow } from '@/lib/calculators/leverage/traceLines';
import CompareTable from './CompareTable';

export interface MarketsStepProps {
  /** "Good and bad markets". */
  title: string;
  heads: { index: string; leveraged: string };
  rows: readonly MarketRow[];
  /** "Months 2x trailed the index", "194 of 480". */
  monthsBehind: { label: string; value: string };
  mathLines: readonly MathLine[];
  showMath: boolean;
}

/** Step 4: the 1-in-10 and typical ending balances of both funds, the worst fall under an ink rule, and the months behind. */
export default function MarketsStep({ title, heads, rows, monthsBehind, mathLines, showMath }: MarketsStepProps) {
  return (
    <FlowStep number={4} title={title}>
      <CompareTable
        caption={`Ending balances and worst fall, index fund and ${heads.leveraged} fund`}
        heads={heads}
        rows={rows.map((row) => ({
          id: row.id,
          index: row.index,
          leveraged: row.leveraged,
          ruled: row.id === 'drawdown',
          label: (
            <span className="inline-flex items-center">
              {row.label}
              {!showMath && row.lines.length > 0 && <InfoPeek label={`Show the math for ${row.label}`} lines={row.lines} />}
            </span>
          ),
        }))}
      />
      <Row label={monthsBehind.label} className="py-2 text-math sm:text-row">
        {monthsBehind.value}
      </Row>
      <MathPanel open={showMath} lines={mathLines} />
    </FlowStep>
  );
}
