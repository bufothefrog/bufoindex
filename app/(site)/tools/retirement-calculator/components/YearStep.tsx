'use client';

import React from 'react';
import { FlowStep, MathPanel, TextButton, type MathLine } from '@/components/flow';
import { compactTick } from '@/lib/chart-scale';
import type { ChartPoint, KeyPoint, YearRow } from '@/lib/calculators/retirement/traceLines';
import { KeyPointChart, KeyPointList } from '@/components/ui/charts/KeyPointChart';

export interface YearStepProps {
  points: readonly ChartPoint[];
  keyPoints: readonly KeyPoint[];
  retirementAge: number;
  /** The chart's accessible name. */
  chartLabel: string;
  mathLines: readonly MathLine[];
  rows: readonly YearRow[];
  showMath: boolean;
}

const COLUMNS: readonly { key: keyof YearRow; head: string }[] = [
  { key: 'age', head: 'Age' },
  { key: 'returnUsed', head: 'Return' },
  { key: 'saved', head: 'Saved' },
  { key: 'incomeNeed', head: 'Need' },
  { key: 'healthcare', head: 'Health' },
  { key: 'socialSecurity', head: 'Soc. Sec.' },
  { key: 'withdrawal', head: 'Withdrawn' },
  { key: 'balance', head: 'Balance' },
];

/** Every year as a table under the math, scrolling sideways inside the step on a phone. */
function YearTable({ rows }: { rows: readonly YearRow[] }) {
  return (
    <div className="mt-3 overflow-x-auto">
      <table className="w-full border-collapse font-mono text-chip leading-[1.7] whitespace-nowrap">
        <thead>
          <tr>
            {COLUMNS.map((c) => (
              <th key={c.key} scope="col" className="border-b border-ink px-1.5 text-right font-semibold first:pl-0 first:text-left">
                {c.head}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.age} className="border-b border-border">
              {COLUMNS.map((c) =>
                c.key === 'age' ? (
                  <th key={c.key} scope="row" className="pr-1.5 text-left font-normal">
                    {row.age}
                  </th>
                ) : (
                  <td key={c.key} className="px-1.5 text-right last:pr-0">
                    {row[c.key]}
                  </td>
                )
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** The table behind an "All years" button, closed until asked for. */
function YearsToggle({ rows }: { rows: readonly YearRow[] }) {
  const [open, setOpen] = React.useState(false);
  const id = React.useId();
  return (
    <>
      <TextButton aria-expanded={open} aria-controls={id} onClick={() => setOpen((o) => !o)}>
        {open ? 'Hide years' : 'All years'}
      </TextButton>
      {open && (
        <div id={id} className="panel-open">
          <YearTable rows={rows} />
        </div>
      )}
    </>
  );
}

/** Step 6: the balance by age, the retirement age dashed, the key points numbered and named under it. */
export default function YearStep({ points, keyPoints, retirementAge, chartLabel, mathLines, rows, showMath }: YearStepProps) {
  const numbered = keyPoints.map((k, i) => ({ ...k, n: i + 1 }));
  return (
    <FlowStep number={6} title="Year by year">
      <KeyPointChart
        points={points.map((p) => ({ x: p.age, y: p.balance }))}
        markers={numbered.map((k) => ({ n: k.n, x: k.age, y: k.balance }))}
        verticalAt={retirementAge}
        yTick={compactTick}
        label={chartLabel}
      />
      <KeyPointList items={numbered} />
      {showMath && (
        <>
          <MathPanel open lines={mathLines} />
          <YearsToggle rows={rows} />
        </>
      )}
    </FlowStep>
  );
}
