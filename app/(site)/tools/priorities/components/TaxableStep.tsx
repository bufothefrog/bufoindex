import type { Route } from 'next';
import React from 'react';
import { FlowNext, FlowStep, MoneySliderRow } from '@/components/flow';
import { calculatorHref } from '@/lib/calculators/registry';
import { balanceWrites } from '@/lib/calculators/priorities/writes';
import Locked from './Locked';
import type { InputStageProps } from './stage';

export type TaxableStepProps = InputStageProps;

/** Stage 4: the taxable brokerage balance and what goes in a month. */
export default function TaxableStep({ values, locks, get, write, onNext, ...stage }: TaxableStepProps) {
  return (
    <FlowStep number={4} title="Taxable" {...stage}>
      <MoneySliderRow
        labelWidth="wide"
        name="balance-taxable"
        label="Balance"
        value={values.balanceTaxable}
        onChange={(value) => write(balanceWrites(get, 'taxable', value))}
        min={0}
        floor={500_000}
        step={1000}
        disabled={locks.balanceTaxable}
        action={locks.balanceTaxable ? <Locked href={calculatorHref('portfolio') as Route} label="Edit brokerage accounts in Rebalance" /> : undefined}
      />
      <MoneySliderRow
        labelWidth="wide"
        name="taxable"
        label="Each month"
        value={values.taxableMonthly}
        onChange={(value) => write([{ path: 'investing.taxableMonthlyContribution', value }])}
        min={0}
        floor={5_000}
        step={25}
      />
      {onNext && <FlowNext onClick={onNext} />}
    </FlowStep>
  );
}
