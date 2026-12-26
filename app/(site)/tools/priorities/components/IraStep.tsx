import type { Route } from 'next';
import React from 'react';
import { FlowNext, FlowStep, MoneySliderRow } from '@/components/flow';
import { calculatorHref } from '@/lib/calculators/registry';
import { balanceWrites, iraWrites } from '@/lib/calculators/priorities/writes';
import Locked from './Locked';
import type { InputStageProps } from './stage';

export type IraStepProps = InputStageProps;

/** Stage 3: the IRA balance and what goes in a month. */
export default function IraStep({ values, locks, get, write, onNext, ...stage }: IraStepProps) {
  return (
    <FlowStep number={3} title="IRA" {...stage}>
      <MoneySliderRow
        labelWidth="wide"
        name="balance-ira"
        label="Balance"
        value={values.balanceIra}
        onChange={(value) => write(balanceWrites(get, 'ira', value))}
        min={0}
        floor={250_000}
        step={1000}
        disabled={locks.balanceIra}
        action={locks.balanceIra ? <Locked href={calculatorHref('retirement') as Route} label="Edit IRA accounts in Retirement" /> : undefined}
      />
      <MoneySliderRow labelWidth="wide" name="ira" label="Each month" value={values.iraMonthly} onChange={(value) => write(iraWrites(get, value))} min={0} floor={1_000} step={25} />
      {onNext && <FlowNext onClick={onNext} />}
    </FlowStep>
  );
}
