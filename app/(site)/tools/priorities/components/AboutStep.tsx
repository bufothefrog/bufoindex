import React from 'react';
import { FlowNext, FlowStep, MoneySliderRow, SliderRow } from '@/components/flow';
import type { InputStageProps } from './stage';

export type AboutStepProps = InputStageProps;

/** Stage 1: age, pay a year and what is invested for retirement so far. */
export default function AboutStep({ values, set, onNext, ...stage }: AboutStepProps) {
  return (
    <FlowStep number={1} title="About you" {...stage}>
      <SliderRow labelWidth="wide" name="age" label="Your age" value={values.age} onChange={(age) => set({ age })} min={18} max={80} step={1} />
      <MoneySliderRow labelWidth="wide" name="pay" label="Pay a year" value={values.pay} onChange={(pay) => set({ pay })} min={0} floor={250_000} step={1000} />
      <MoneySliderRow labelWidth="wide" name="saved" label="Invested so far" value={values.saved} onChange={(saved) => set({ saved })} min={0} floor={500_000} step={1000} />
      {onNext && <FlowNext onClick={onNext} />}
    </FlowStep>
  );
}
