import type { Route } from 'next';
import React from 'react';
import { FlowNext, FlowStep, MoneySliderRow } from '@/components/flow';
import { calculatorHref } from '@/lib/calculators/registry';
import { debtWrites, emergencyWrites } from '@/lib/calculators/priorities/writes';
import Locked from './Locked';
import type { InputStageProps } from './stage';

export type SafetyStepProps = InputStageProps;

/** Stage 5: must-pay costs a month, the emergency fund and the debt above the high-interest line. */
export default function SafetyStep({ values, locks, get, write, onNext, ...stage }: SafetyStepProps) {
  const paycheck = calculatorHref('paycheck') as Route;
  return (
    <FlowStep number={5} title="Safety net" {...stage}>
      <MoneySliderRow labelWidth="wide" name="must-pay" label="Bills a month" value={values.mustPayMonthly} onChange={(value) => write([{ path: 'spending.necessaryMonthly', value }])} min={0} floor={10_000} step={50} />
      <MoneySliderRow
        labelWidth="wide"
        name="emergency"
        label="Emergency fund"
        value={values.emergencyFund}
        onChange={(value) => write(emergencyWrites(get, value))}
        min={0}
        floor={50_000}
        step={500}
        disabled={locks.emergencyFund}
        action={locks.emergencyFund ? <Locked href={paycheck} label="Edit emergency fund accounts in Paycheck" /> : undefined}
      />
      <MoneySliderRow
        labelWidth="wide"
        name="debt"
        label="Debt above 7%"
        value={values.highInterestDebt}
        onChange={(value) => write(debtWrites(get, { balance: value, rate: values.debtRate }))}
        min={0}
        floor={50_000}
        step={500}
        disabled={locks.highInterestDebt}
        action={locks.highInterestDebt ? <Locked href={paycheck} label="Edit debts in Paycheck" /> : undefined}
      />
      {onNext && <FlowNext onClick={onNext} />}
    </FlowStep>
  );
}
