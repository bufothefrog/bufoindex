import React from 'react';
import { FlowNext, FlowStep, SliderRow } from '@/components/flow';
import type { InputStageProps } from './stage';

export type SavingStepProps = InputStageProps;

const pct = (fraction: number) => Number((fraction * 100).toFixed(2));
const frac = (percent: number) => Number((percent / 100).toFixed(4));

/** Stage 2: what the visitor puts in and how far the employer matches it, both as a share of pay. */
export default function SavingStep({ values, set, onNext, ...stage }: SavingStepProps) {
  return (
    <FlowStep number={2} title="Saving now" {...stage}>
      <SliderRow labelWidth="wide" name="your-rate" label="You put in" value={pct(values.yourRate)} onChange={(p) => set({ yourRate: frac(p) })} min={0} max={50} step={0.5} suffix="%" />
      <SliderRow labelWidth="wide" name="match-up-to" label="Match up to" value={pct(values.matchUpTo)} onChange={(p) => set({ matchUpTo: frac(p) })} min={0} max={10} step={0.5} suffix="%" />
      {onNext && <FlowNext onClick={onNext} />}
    </FlowStep>
  );
}
