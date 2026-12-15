'use client';

import React, { useState } from 'react';
import { AddLink, Chip, FIELD, FlowNext, FlowStep, TextButton } from '@/components/flow';
import { NumberInput } from '@/components/ui/inputs';
import { addAccountRow, removeAccountRow, setAccountBalance } from '@/lib/calculators/portfolio/accountWrites';
import { ADDABLE_KINDS, savedAccounts } from '@/lib/calculators/retirement/pageText';
import type { Get, Write } from '@/lib/fields/types';
import { cn } from '@/lib/utils';
import type { StageProps } from './GoalStep';

export interface HaveStepProps extends StageProps {
  get: Get;
  write: (writes: Write[]) => void;
  /** Shown while this is the last stage revealed. */
  onNext?: () => void;
}

/** Stage 3: each invested account's balance (or its holdings' value), Remove, and "+ Add account". */
export default function HaveStep({ get, write, onNext, ...stage }: HaveStepProps) {
  const [choosing, setChoosing] = useState(false);
  const accounts = savedAccounts(get);
  return (
    <FlowStep number={3} title="What you have" {...stage}>
      <section aria-label="Saved" className="border-t border-border pt-[9px] pb-1">
        {accounts.map((account) => (
          <div key={account.id} className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 py-1.5">
            <span className="min-w-0 text-row">{account.name}</span>
            <span className="ml-auto flex items-center gap-2">
              {account.holdings ? (
                <span className="font-mono text-chip text-muted-foreground sm:text-math">{account.holdings}</span>
              ) : (
                <NumberInput
                  name={`saved-${account.id}`}
                  label=""
                  ariaLabel={`Balance, ${account.name}`}
                  value={account.balance}
                  showZero
                  onChange={(balance) => write(setAccountBalance(get, account.id, balance))}
                  min={0}
                  prefix="$"
                  size="sm"
                  className="w-32 space-y-0"
                  inputClassName={cn(FIELD, 'pr-2 pl-6 text-right font-mono')}
                />
              )}
              <TextButton onClick={() => write(removeAccountRow(get, account.id))} aria-label={`Remove ${account.name}`} className="-mr-1">
                Remove
              </TextButton>
            </span>
          </div>
        ))}
        <AddLink aria-expanded={choosing} onClick={() => setChoosing(!choosing)}>
          + Add account
        </AddLink>
        {choosing && (
          <div role="group" aria-label="Add account" className="panel-open flex flex-wrap gap-1.5 pt-1.5">
            {ADDABLE_KINDS.map((option) => (
              <Chip
                key={option.kind}
                onClick={() => {
                  write(addAccountRow(get, option.kind).writes);
                  setChoosing(false);
                }}
              >
                {option.label}
              </Chip>
            ))}
          </div>
        )}
      </section>
      {onNext && <FlowNext onClick={onNext} />}
    </FlowStep>
  );
}
