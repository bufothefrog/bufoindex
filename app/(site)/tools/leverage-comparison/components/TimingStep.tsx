'use client';

import React, { useState } from 'react';
import { FlowStep, MathPanel, Pill, Row, type MathLine } from '@/components/flow';
import type { TimingRow } from '@/lib/calculators/leverage/traceLines';
import CompareTable from './CompareTable';

export interface TimingStepProps {
  /** "Monthly or once a year". */
  title: string;
  heads: { index: string; leveraged: string };
  rows: readonly TimingRow[];
  /** "2x ends behind", "40% monthly, 40% yearly". */
  behind: { label: string; value: string };
  mathLines: readonly MathLine[];
  showMath: boolean;
}

/** Step 6: closed behind Open; opened in place, the typical ending balances when the same money goes in monthly or at the start of each year. */
export default function TimingStep({ title, heads, rows, behind, mathLines, showMath }: TimingStepProps) {
  const [open, setOpen] = useState(false);
  return (
    <FlowStep
      number={6}
      title={title}
      right={
        <Pill aria-expanded={open} onClick={() => setOpen(!open)}>
          {open ? 'Close' : 'Open'}
        </Pill>
      }
    >
      {open && (
        <div className="panel-open">
          <div className="mt-1">
            <CompareTable
              caption={`Typical ending balances, monthly or at the start of each year, index fund and ${heads.leveraged} fund`}
              heads={heads}
              rows={rows.map((row) => ({ id: row.id, label: row.label, index: row.index, leveraged: row.leveraged }))}
            />
          </div>
          <Row label={behind.label} className="border-t-2 border-ink py-2 text-math sm:text-row">
            {behind.value}
          </Row>
          <MathPanel open={showMath} lines={mathLines} />
        </div>
      )}
    </FlowStep>
  );
}
