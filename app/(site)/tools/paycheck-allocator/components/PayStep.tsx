import React from 'react';
import { AddLink, FlowStep, MathPanel, MoneySliderRow, TextButton, type MathLine } from '@/components/flow';
import { BONUS_AMOUNT, BONUS_FREQUENCY, HAS_BONUS } from '@/lib/calculators/paycheck/fields';
import { GROSS_PAY, NET_PAY } from '@/lib/fields/shared';
import type { Get, Write } from '@/lib/fields/types';
import { ChoiceChips, num } from '@/components/fields/FlowFields';

/** The pay sliders' smallest max; the take-home shares it so the two read on one scale. */
const PAY_FLOOR = 10_000;
const BONUS_FLOOR = 20_000;

export interface PayStepProps {
  get: Get;
  write: (writes: Write[]) => void;
  /** The take-home's message while it is above gross pay. */
  error?: string;
  /** The step's math; null while there is no valid run. */
  mathLines: readonly MathLine[] | null;
  showMath: boolean;
}

/** Step 1: pay before tax and take-home, and a bonus behind "+ Add bonus". */
export default function PayStep({ get, write, error, mathLines, showMath }: PayStepProps) {
  const hasBonus = get(HAS_BONUS.path) === true;
  const right = error ? (
    <span role="alert" className="text-chip text-warning">
      {error}
    </span>
  ) : undefined;
  return (
    <FlowStep number={1} title="Paycheck" right={right}>
      <MoneySliderRow
        labelWidth="wide"
        name="gross"
        label="Before tax"
        value={num(get, GROSS_PAY.path)}
        onChange={(value) => write([{ path: GROSS_PAY.path, value }])}
        min={GROSS_PAY.min ?? 0}
        floor={PAY_FLOOR}
      />
      <MoneySliderRow
        labelWidth="wide"
        name="net"
        label="Take-home"
        value={num(get, NET_PAY.path)}
        onChange={(value) => write([{ path: NET_PAY.path, value }])}
        min={NET_PAY.min ?? 0}
        floor={PAY_FLOOR}
        invalid={Boolean(error)}
      />
      {hasBonus ? (
        <div role="group" aria-label="Bonus" className="mt-1.5 border-t border-border pt-1.5">
          <MoneySliderRow
            labelWidth="wide"
            name="bonus"
            label="Bonus"
            value={num(get, BONUS_AMOUNT.path)}
            onChange={(value) => write([{ path: BONUS_AMOUNT.path, value }])}
            min={BONUS_AMOUNT.min ?? 0}
            floor={BONUS_FLOOR}
          />
          <div className="flex flex-wrap items-center justify-between gap-2 pt-1.5">
            <ChoiceChips spec={BONUS_FREQUENCY} get={get} write={write} label="How often" />
            <TextButton onClick={() => write([{ path: HAS_BONUS.path, value: false }])}>Remove bonus</TextButton>
          </div>
        </div>
      ) : (
        <AddLink onClick={() => write([{ path: HAS_BONUS.path, value: true }])}>+ Add bonus</AddLink>
      )}
      {mathLines && <MathPanel open={showMath} lines={mathLines} />}
    </FlowStep>
  );
}
