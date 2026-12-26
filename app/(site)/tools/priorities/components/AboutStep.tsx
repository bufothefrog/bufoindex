import React from 'react';
import { FlowNext, FlowStep, MoneySliderRow, SliderRow } from '@/components/flow';
import { payAYearWrites } from '@/lib/calculators/priorities/writes';
import type { InputStageProps } from './stage';

export type AboutStepProps = InputStageProps;

/** Stage 1: age, pay a year and the age to retire at. */
export default function AboutStep({ values, get, write, onNext, appear, focusOnMount, onFocused }: AboutStepProps) {
  return (
    <FlowStep number={1} title="About you" appear={appear} focusOnMount={focusOnMount} onFocused={onFocused}>
      <SliderRow labelWidth="wide" name="age" label="Your age" value={values.age} onChange={(value) => write([{ path: 'person.age', value }])} min={18} max={80} step={1} />
      <MoneySliderRow labelWidth="wide" name="pay" label="Pay a year" value={values.pay} onChange={(value) => write(payAYearWrites(get, value))} min={0} floor={250_000} step={1000} />
      <SliderRow labelWidth="wide" name="retire-at" label="Retire at" value={values.retireAt} onChange={(value) => write([{ path: 'person.retirementAge', value }])} min={40} max={80} step={1} />
      {onNext && <FlowNext onClick={onNext} />}
    </FlowStep>
  );
}
