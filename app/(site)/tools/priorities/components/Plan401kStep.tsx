import type { Route } from 'next';
import React from 'react';
import { FlowNext, FlowStep, MoneySliderRow, SliderRow } from '@/components/flow';
import { calculatorHref } from '@/lib/calculators/registry';
import { balanceWrites, matchWrites, plan401kWrites } from '@/lib/calculators/priorities/writes';
import Locked from './Locked';
import type { InputStageProps } from './stage';

export type Plan401kStepProps = InputStageProps;

const pct = (fraction: number) => Number((fraction * 100).toFixed(2));
const frac = (percent: number) => Number((percent / 100).toFixed(4));

/** Stage 2: the 401(k) balance, what goes in a month and how far the employer matches it (the share of pay, as plans state it). */
export default function Plan401kStep({ values, locks, get, write, onNext, ...stage }: Plan401kStepProps) {
  return (
    <FlowStep number={2} title="Your 401(k)" {...stage}>
      <MoneySliderRow
        labelWidth="wide"
        name="balance-401k"
        label="Balance"
        value={values.balance401k}
        onChange={(value) => write(balanceWrites(get, '401k', value))}
        min={0}
        floor={500_000}
        step={1000}
        disabled={locks.balance401k}
        action={locks.balance401k ? <Locked href={calculatorHref('retirement') as Route} label="Edit 401(k) accounts in Retirement" /> : undefined}
      />
      <MoneySliderRow labelWidth="wide" name="plan-401k" label="Each month" value={values.plan401kMonthly} onChange={(value) => write(plan401kWrites(get, value))} min={0} floor={2_500} step={25} />
      <SliderRow labelWidth="wide" name="match-up-to" label="Match up to" value={pct(values.matchUpTo)} onChange={(p) => write(matchWrites(get, frac(p)))} min={0} max={10} step={0.5} suffix="% pay" />
      {onNext && <FlowNext onClick={onNext} />}
    </FlowStep>
  );
}
