'use client';

import React from 'react';
import { Chip, FlowStep, PanelLabel, TextButton, type MathLine } from '@/components/flow';
import { LIFE_EXPECTANCY, planToChoices } from '@/lib/calculators/retirement/fields';
import { RETIREMENT_AGE } from '@/lib/fields/shared';
import type { Get, Write } from '@/lib/fields/types';
import type { StageProps } from './GoalStep';
import { compactTick } from '@/lib/chart-scale';
import type { ChartPoint, KeyPoint, YearRow } from '@/lib/calculators/retirement/traceLines';
import { KeyPointChart, KeyPointList } from '@/components/ui/charts/KeyPointChart';

export interface YearStepProps extends StageProps {
  get: Get;
  write: (writes: Write[]) => void;
  /** The plan-to-age message while it is below retire at. */
  planError?: string;
  /** The last run's years; null while an input rule fails (only the plan-to chips show, to fix it). */
  run: YearRun | null;
}

export interface YearRun {
  points: readonly ChartPoint[];
  keyPoints: readonly KeyPoint[];
  retirementAge: number;
  /** The chart's accessible name. */
  chartLabel: string;
  mathLines: readonly MathLine[];
  rows: readonly YearRow[];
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

/**
 * What-if 1: the balance by age, the retirement age dashed, the key points
 * numbered and named under it, and the age the plan runs to.
 */
export default function YearStep({ get, write, planError, run, ...stage }: YearStepProps) {
  const numbered = run ? run.keyPoints.map((k, i) => ({ ...k, n: i + 1 })) : [];
  const planTo = get(LIFE_EXPECTANCY.path);
  const retireAt = get(RETIREMENT_AGE.path);
  return (
    <FlowStep number="+1" title="Year by year" math={run?.mathLines} {...stage}>
      {run && (
        <>
          <KeyPointChart
            points={run.points.map((p) => ({ x: p.age, y: p.balance }))}
            markers={numbered.map((k) => ({ n: k.n, x: k.age, y: k.balance }))}
            verticalAt={run.retirementAge}
            yTick={compactTick}
            label={run.chartLabel}
          />
          <KeyPointList items={numbered} />
        </>
      )}
      <div className={run ? 'pt-3' : undefined}>
        <PanelLabel>Plan to age</PanelLabel>
        <div role="group" aria-label="Plan to age" className="flex flex-wrap gap-1.5">
          {planToChoices(planTo).map((age) => {
            const on = age === planTo;
            return (
              <Chip
                key={age}
                pressed={on}
                filled={on}
                // The plan has to run past retirement, so ages at or below it are off.
                disabled={typeof retireAt === 'number' && age <= retireAt}
                onClick={() => write([{ path: LIFE_EXPECTANCY.path, value: age }])}
              >
                {age}
              </Chip>
            );
          })}
        </div>
        {planError && (
          <p role="alert" className="pt-1 text-chip text-warning">
            {planError}
          </p>
        )}
      </div>
      {run && <YearsToggle rows={run.rows} />}
    </FlowStep>
  );
}
