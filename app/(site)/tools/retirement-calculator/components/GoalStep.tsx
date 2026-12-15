import React from 'react';
import { FlowNext, FlowStep, MathPanel, MoneySliderRow, SliderRow, type FlowStepProps, type MathLine } from '@/components/flow';
import { num } from '@/components/fields/FlowFields';
import { TARGET_RETIREMENT_INCOME } from '@/lib/calculators/retirement/fields';
import { AGE, RETIREMENT_AGE } from '@/lib/fields/shared';
import type { Get, Write } from '@/lib/fields/types';

export type StageProps = Pick<FlowStepProps, 'appear' | 'focusOnMount' | 'onFocused'>;

export interface GoalStepProps extends StageProps {
  get: Get;
  write: (writes: Write[]) => void;
  /** The retire-at message while it is not above the age, else the plan-to message. */
  error?: string;
  mathLines: readonly MathLine[] | null;
  showMath: boolean;
  /** Shown while this is the last stage revealed. */
  onNext?: () => void;
}

const SPEND_FLOOR = 120_000;

/** Stage 1: the age to retire at, the age now and what to spend a year in today's dollars. */
export default function GoalStep({ get, write, error, mathLines, showMath, onNext, ...stage }: GoalStepProps) {
  const right = error ? (
    <span role="alert" className="text-chip text-warning">
      {error}
    </span>
  ) : undefined;
  return (
    <FlowStep number={1} title="Goal" right={right} {...stage}>
      <SliderRow
        labelWidth="wide"
        name="retire-at"
        label="Retire at"
        value={num(get, RETIREMENT_AGE.path)}
        onChange={(value) => write([{ path: RETIREMENT_AGE.path, value }])}
        min={RETIREMENT_AGE.min ?? 30}
        max={RETIREMENT_AGE.max ?? 85}
        step={1}
        invalid={Boolean(error)}
      />
      <SliderRow
        labelWidth="wide"
        name="age"
        label="Your age now"
        value={Number(get(AGE.path) ?? AGE.min)}
        onChange={(value) => write([{ path: AGE.path, value }])}
        min={AGE.min ?? 0}
        max={AGE.max ?? 100}
        step={AGE.step ?? 1}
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
      {mathLines && <MathPanel open={showMath} lines={mathLines} />}
      {onNext && <FlowNext onClick={onNext} />}
    </FlowStep>
  );
}
