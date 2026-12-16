'use client';

import React from 'react';
import { AddChoices, FIELD, FlowNext, FlowStep, TextButton } from '@/components/flow';
import { NumberInput } from '@/components/ui/inputs';
import { addAccountRow, removeAccountRow, setAccountBalance } from '@/lib/calculators/portfolio/accountWrites';
import { ADDABLE_KINDS, savedAccounts } from '@/lib/calculators/retirement/pageText';
import type { Get, Write } from '@/lib/fields/types';
import type { AccountKind } from '@/lib/profile/accounts';
import { cn } from '@/lib/utils';
import type { StageProps } from './GoalStep';

export interface HaveStepProps extends StageProps {
  get: Get;
  write: (writes: Write[]) => void;
  /** Shown while this is the last stage revealed. */
  onNext?: () => void;
  /** A first pass: the list started empty and the add chips show at once, with "No more accounts" in place of Next. */
  asking?: boolean;
  /** "No more accounts". */
  onDone?: () => void;
}

/**
 * Stage 3: each invested account's balance (or its holdings' value), Remove,
 * and the add chips. On a first pass the list starts empty and asks: the
 * chips show at once, each pick adds an account at $0, and "No more
 * accounts" folds them behind "+ Add account" and brings Next.
 */
export default function HaveStep({ get, write, onNext, asking = false, onDone, ...stage }: HaveStepProps) {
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
        <AddChoices
          label="Add account"
          options={ADDABLE_KINDS.map((option) => ({ value: option.kind, label: option.label }))}
          onAdd={(kind) => write(addAccountRow(get, kind as AccountKind).writes)}
          asking={asking}
          onDone={onDone}
        />
      </section>
      {onNext && !asking && <FlowNext onClick={onNext} />}
    </FlowStep>
  );
}
