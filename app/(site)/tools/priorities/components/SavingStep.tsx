import React from 'react';
import { FlowNext, FlowStep, MoneySliderRow, SliderRow } from '@/components/flow';
import type { InputStageProps } from './stage';

export type SavingStepProps = InputStageProps;

const pct = (fraction: number) => Number((fraction * 100).toFixed(2));
const frac = (percent: number) => Number((percent / 100).toFixed(4));

/** Stage 2: what goes into the workplace 401(k) a month, and how far the employer matches it (the share of pay, as plans state it). */
export default function SavingStep({ values, set, onNext, ...stage }: SavingStepProps) {
  return (
    <FlowStep number={2} title="Your 401(k)" {...stage}>
      <MoneySliderRow labelWidth="wide" name="plan-401k" label="Each month" value={values.plan401kMonthly} onChange={(plan401kMonthly) => set({ plan401kMonthly })} min={0} floor={2_500} step={25} />
      <SliderRow labelWidth="wide" name="match-up-to" label="Match up to" value={pct(values.matchUpTo)} onChange={(p) => set({ matchUpTo: frac(p) })} min={0} max={10} step={0.5} suffix="% pay" />
      {onNext && <FlowNext onClick={onNext} />}
    </FlowStep>
  );
}
