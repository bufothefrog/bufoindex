import React from 'react';
import { FlowNext, FlowStep, MoneySliderRow } from '@/components/flow';
import type { InputStageProps } from './stage';

export type SafetyStepProps = InputStageProps;

/** Stage 3: must-pay costs a month, the emergency fund and the debt above the high-interest line. */
export default function SafetyStep({ values, set, onNext, ...stage }: SafetyStepProps) {
  return (
    <FlowStep number={4} title="Safety net" {...stage}>
      <MoneySliderRow labelWidth="wide" name="must-pay" label="Bills a month" value={values.mustPayMonthly} onChange={(mustPayMonthly) => set({ mustPayMonthly })} min={0} floor={10_000} step={50} />
      <MoneySliderRow labelWidth="wide" name="emergency" label="Emergency fund" value={values.emergencyFund} onChange={(emergencyFund) => set({ emergencyFund })} min={0} floor={50_000} step={500} />
      <MoneySliderRow labelWidth="wide" name="debt" label="Debt above 7%" value={values.highInterestDebt} onChange={(highInterestDebt) => set({ highInterestDebt })} min={0} floor={50_000} step={500} />
      {onNext && <FlowNext onClick={onNext} />}
    </FlowStep>
  );
}
