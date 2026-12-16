import React from 'react';
import { FlowNext, FlowStep, MoneySliderRow, SliderRow, type FlowStepProps, type MathLine } from '@/components/flow';
import { ChoiceChips, num } from '@/components/fields/FlowFields';
import { PAY_FREQUENCY_CHIPS } from '@/lib/calculators/paycheck/pageText';
import { AGE, GROSS_PAY, NET_PAY, PAY_FREQUENCY } from '@/lib/fields/shared';
import type { Get, Write } from '@/lib/fields/types';

/** The props a guided stage takes from the page: it fades in when revealed and its title takes focus. */
export type StageProps = Pick<FlowStepProps, 'appear' | 'focusOnMount' | 'onFocused'>;

/** The pay sliders' smallest max; the take-home shares it so the two read on one scale. */
const PAY_FLOOR = 10_000;

export interface PayStepProps extends StageProps {
  get: Get;
  write: (writes: Write[]) => void;
  /** The take-home's message while it is above gross pay. */
  error?: string;
  /** The step's math; null while there is no valid run. */
  mathLines: readonly MathLine[] | null;
  /** Reveals Spending; absent once it is shown. */
  onNext?: () => void;
}

/** Stage 1: how often pay comes, pay before tax, take-home and age. */
export default function PayStep({ get, write, error, mathLines, onNext, ...stage }: PayStepProps) {
  const right = error ? (
    <span role="alert" className="text-chip text-warning">
      {error}
    </span>
  ) : undefined;
  return (
    <FlowStep number={1} title="Your paycheck" math={mathLines} right={right} {...stage}>
      <div className="pb-1.5">
        <ChoiceChips spec={PAY_FREQUENCY} get={get} write={write} labels={PAY_FREQUENCY_CHIPS} />
      </div>
      <MoneySliderRow
        labelWidth="wide"
        name="gross"
        label="Before tax"
        value={num(get, GROSS_PAY.path)}
        onChange={(value) => write([{ path: GROSS_PAY.path, value }])}
        min={GROSS_PAY.min ?? 0}
        floor={PAY_FLOOR}
      />
      <MoneySliderRow
        labelWidth="wide"
        name="net"
        label="Take-home"
        value={num(get, NET_PAY.path)}
        onChange={(value) => write([{ path: NET_PAY.path, value }])}
        min={NET_PAY.min ?? 0}
        floor={PAY_FLOOR}
        invalid={Boolean(error)}
      />
      <SliderRow
        labelWidth="wide"
        name="age"
        label="Age"
        value={Number(get(AGE.path) ?? AGE.min)}
        onChange={(value) => write([{ path: AGE.path, value }])}
        min={AGE.min ?? 0}
        max={AGE.max ?? 100}
        step={AGE.step ?? 1}
      />
      {onNext && <FlowNext onClick={onNext} />}
    </FlowStep>
  );
}
