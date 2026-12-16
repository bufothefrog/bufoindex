import React from 'react';
import { FlowNext, FlowStep, MoneySliderRow, type MathLine } from '@/components/flow';
import { FUN_MONEY_MAX, FUN_MONEY_MIN } from '@/lib/calculators/paycheck/fields';
import { NECESSARY_MONTHLY } from '@/lib/fields/shared';
import type { Get, Write } from '@/lib/fields/types';
import { num } from '@/components/fields/FlowFields';
import type { StageProps } from './PayStep';

const BILLS_FLOOR = 8_000;
const FUN_FLOOR = 2_000;

export interface SpendingStepProps extends StageProps {
  get: Get;
  write: (writes: Write[]) => void;
  /** The fun-money message while the minimum is above the maximum. */
  error?: string;
  mathLines: readonly MathLine[] | null;
  /** Reveals What you have; absent once it is shown. */
  onNext?: () => void;
}

/** Stage 2: bills a month and the fun-money range. */
export default function SpendingStep({ get, write, error, mathLines, onNext, ...stage }: SpendingStepProps) {
  const right = error ? (
    <span role="alert" className="text-chip text-warning">
      {error}
    </span>
  ) : undefined;
  return (
    <FlowStep number={2} title="Spending" math={mathLines} right={right} {...stage}>
      <MoneySliderRow
        labelWidth="wide"
        name="bills"
        label="Bills a month"
        value={num(get, NECESSARY_MONTHLY.path)}
        onChange={(value) => write([{ path: NECESSARY_MONTHLY.path, value }])}
        min={NECESSARY_MONTHLY.min ?? 0}
        floor={BILLS_FLOOR}
      />
      <MoneySliderRow
        labelWidth="wide"
        name="fun-min"
        label="Fun, at least"
        value={num(get, FUN_MONEY_MIN.path)}
        onChange={(value) => write([{ path: FUN_MONEY_MIN.path, value }])}
        min={FUN_MONEY_MIN.min ?? 0}
        floor={FUN_FLOOR}
        invalid={Boolean(error)}
      />
      <MoneySliderRow
        labelWidth="wide"
        name="fun-max"
        label="Fun, at most"
        value={num(get, FUN_MONEY_MAX.path)}
        onChange={(value) => write([{ path: FUN_MONEY_MAX.path, value }])}
        min={FUN_MONEY_MAX.min ?? 0}
        floor={FUN_FLOOR}
        invalid={Boolean(error)}
      />
      {onNext && <FlowNext onClick={onNext} />}
    </FlowStep>
  );
}
