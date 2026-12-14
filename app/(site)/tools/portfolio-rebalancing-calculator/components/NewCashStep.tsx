'use client';

import React, { useState } from 'react';
import { FlowStep, MathPanel, SliderRow, type MathLine } from '@/components/flow';
import { TextButton } from './parts';

/** The slider's floor; it grows when a typed amount goes past it, and never shrinks while the page is open. */
const MIN_SLIDER_MAX = 2000;
/** Typed amounts may go well past the slider. */
const TYPED_MAX = 100_000_000;

export interface NewCashAccount {
  id: string;
  name: string;
  amount: number;
  /** "$500": the normal amount, while a typed amount differs from it and it is above 0; else null. */
  auto: string | null;
}

export interface NewCashStepProps {
  accounts: readonly NewCashAccount[];
  onChange: (accountId: string, amount: number) => void;
  /** Drops the typed amount, back to the normal one. */
  onAuto: (accountId: string) => void;
  /** The step's math (the cash total); null while there is no valid run. */
  mathLines: readonly MathLine[] | null;
  showMath: boolean;
}

function roundUp(value: number): number {
  return Math.ceil(value / 1000) * 1000;
}

function CashRow({ account, onChange, onAuto }: { account: NewCashAccount } & Pick<NewCashStepProps, 'onChange' | 'onAuto'>) {
  const [max, setMax] = useState(() => Math.max(MIN_SLIDER_MAX, roundUp(account.amount * 2)));
  const sliderMax = account.amount > max ? roundUp(account.amount * 2) : max;
  if (sliderMax !== max) setMax(sliderMax);
  return (
    <>
      <SliderRow
        name={`cash-${account.id}`}
        label={account.name}
        value={account.amount}
        onChange={(amount) => onChange(account.id, amount)}
        min={0}
        max={sliderMax}
        inputMax={TYPED_MAX}
        step={10}
        prefix="$"
      />
      {account.auto && (
        <div className="-mt-1.5 flex justify-end">
          <TextButton onClick={() => onAuto(account.id)} aria-label={`${account.name}: back to Auto ${account.auto}`} className="-mr-1 font-mono">
            Auto {account.auto}
          </TextButton>
        </div>
      )}
    </>
  );
}

/** Step 3: this run's new cash, one slider per account that can take it. */
export default function NewCashStep({ accounts, onChange, onAuto, mathLines, showMath }: NewCashStepProps) {
  return (
    <FlowStep number={3} title="New cash">
      {accounts.length === 0 ? (
        <p className="text-row text-muted-foreground">No account can take new cash.</p>
      ) : (
        accounts.map((account) => <CashRow key={account.id} account={account} onChange={onChange} onAuto={onAuto} />)
      )}
      {mathLines && <MathPanel open={showMath} lines={mathLines} />}
    </FlowStep>
  );
}
