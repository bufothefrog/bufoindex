import React from 'react';
import { FlowNext, FlowStep, MoneySliderRow } from '@/components/flow';
import type { InputStageProps } from './stage';

export type OutsideStepProps = InputStageProps;

/** Stage 3: what goes into an IRA and a taxable account a month. */
export default function OutsideStep({ values, set, onNext, ...stage }: OutsideStepProps) {
  return (
    <FlowStep number={3} title="IRA and taxable" {...stage}>
      <MoneySliderRow labelWidth="wide" name="ira" label="IRA a month" value={values.iraMonthly} onChange={(iraMonthly) => set({ iraMonthly })} min={0} floor={1_000} step={25} />
      <MoneySliderRow labelWidth="wide" name="taxable" label="Taxable a month" value={values.taxableMonthly} onChange={(taxableMonthly) => set({ taxableMonthly })} min={0} floor={5_000} step={25} />
      {onNext && <FlowNext onClick={onNext} />}
    </FlowStep>
  );
}
