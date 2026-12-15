import React from 'react';
import { FlowStep, MathPanel, MoneySliderRow, SliderRow, type MathLine } from '@/components/flow';
import { num } from '@/components/fields/FlowFields';
import { LIFE_EXPECTANCY, TARGET_RETIREMENT_INCOME } from '@/lib/calculators/retirement/fields';
import { RETIREMENT_AGE } from '@/lib/fields/shared';
import type { Get, Write } from '@/lib/fields/types';

export interface RetirementStepProps {
  get: Get;
  write: (writes: Write[]) => void;
  /** The retire-at message while it is not above the age. */
  retireError?: string;
  /** The plan-to-age message while it is below retire at. */
  planError?: string;
  mathLines: readonly MathLine[] | null;
  showMath: boolean;
}

const SPEND_FLOOR = 120_000;

/** Step 2: when to retire, what to spend a year in today's dollars, and the age the plan runs to. */
export default function RetirementStep({ get, write, retireError, planError, mathLines, showMath }: RetirementStepProps) {
  const error = retireError ?? planError;
  const right = error ? (
    <span role="alert" className="text-chip text-warning">
      {error}
    </span>
  ) : undefined;
  return (
    <FlowStep number={2} title="Retirement" right={right}>
      <SliderRow
        labelWidth="wide"
        name="retire-at"
        label="Retire at"
        value={num(get, RETIREMENT_AGE.path)}
        onChange={(value) => write([{ path: RETIREMENT_AGE.path, value }])}
        min={RETIREMENT_AGE.min ?? 30}
        max={RETIREMENT_AGE.max ?? 85}
        step={1}
        invalid={Boolean(retireError)}
      />
      <MoneySliderRow
        labelWidth="wide"
        name="spend"
        label="Spend a year"
        value={num(get, TARGET_RETIREMENT_INCOME.path)}
        onChange={(value) => write([{ path: TARGET_RETIREMENT_INCOME.path, value }])}
        min={0}
        floor={SPEND_FLOOR}
        step={500}
      />
      <SliderRow
        labelWidth="wide"
        name="plan-to"
        label="Plan to age"
        value={num(get, LIFE_EXPECTANCY.path)}
        onChange={(value) => write([{ path: LIFE_EXPECTANCY.path, value }])}
        min={LIFE_EXPECTANCY.min ?? 50}
        max={LIFE_EXPECTANCY.max ?? 110}
        step={1}
        invalid={Boolean(planError)}
      />
      {mathLines && <MathPanel open={showMath} lines={mathLines} />}
    </FlowStep>
  );
}
