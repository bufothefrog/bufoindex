'use client';

import React, { useState } from 'react';
import { AddLink, Chip, FIELD, FlowStep, MathPanel, MoneySliderRow, TextButton, type MathLine } from '@/components/flow';
import { ChoiceChips } from '@/components/fields/FlowFields';
import { NumberInput } from '@/components/ui/inputs';
import { addAccountRow, removeAccountRow, setAccountBalance } from '@/lib/calculators/portfolio/accountWrites';
import { IRA_ROTH_TIMING, IRA_TRADITIONAL_TIMING, TAXABLE_TIMING } from '@/lib/calculators/retirement/fields';
import { ADDABLE_KINDS, autoLabel, payAYear, payAYearWrites, savedAccounts, savedText } from '@/lib/calculators/retirement/pageText';
import { MONTHLY_INVESTING } from '@/lib/fields/shared';
import type { Get, Write } from '@/lib/fields/types';
import { monthlyInvesting, monthlyInvestingAuto } from '@/lib/profile/accounts';
import { cn } from '@/lib/utils';

export interface TodayStepProps {
  get: Get;
  write: (writes: Write[]) => void;
  mathLines: readonly MathLine[] | null;
  showMath: boolean;
}

const MONTHLY_FLOOR = 4_000;
const PAY_FLOOR = 250_000;
const TIMING = [IRA_TRADITIONAL_TIMING, IRA_ROTH_TIMING, TAXABLE_TIMING] as const;

const ROW = 'flex w-full items-baseline justify-between gap-3 border-t border-border py-[9px] text-left';

/** The Saved row opened in place: each invested account's balance, Remove, and "+ Add account". */
function SavedAccounts({ get, write, onDone }: Pick<TodayStepProps, 'get' | 'write'> & { onDone: () => void }) {
  const [choosing, setChoosing] = useState(false);
  const accounts = savedAccounts(get);
  return (
    <section aria-label="Saved" className="panel-open border-t border-border pt-[9px] pb-3">
      <div className="flex items-baseline justify-between gap-3 pb-1.5 font-semibold">
        <span>Saved</span>
        <TextButton onClick={onDone} className="-my-2 -mr-1 font-normal">
          Done
        </TextButton>
      </div>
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
  );
}

/**
 * Step 1: what is saved (a row that opens in place to the account balances),
 * the monthly saving and the pay a year. Monthly saving is Auto (the sum of
 * the contributions) until moved; a text button goes back to Auto, and on
 * Auto a second one opens the once-a-year timing of the IRA and taxable parts.
 */
export default function TodayStep({ get, write, mathLines, showMath }: TodayStepProps) {
  const [savedOpen, setSavedOpen] = useState(false);
  const [timingOpen, setTimingOpen] = useState(false);
  const auto = get(MONTHLY_INVESTING.path) === null;
  const timing = TIMING.filter((spec) => spec.visibleWhen?.(get) ?? true);
  return (
    <FlowStep number={1} title="Today">
      {savedOpen ? (
        <SavedAccounts get={get} write={write} onDone={() => setSavedOpen(false)} />
      ) : (
        <button
          type="button"
          aria-expanded={false}
          onClick={() => setSavedOpen(true)}
          className={cn(ROW, 'mb-1.5 hover:bg-muted/50 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-hidden')}
        >
          <span className="font-semibold">Saved</span>
          <span className="min-w-0 text-right font-mono text-chip text-muted-foreground sm:text-math">{savedText(get)}</span>
        </button>
      )}
      <MoneySliderRow
        labelWidth="wide"
        name="monthly"
        label="Each month"
        value={monthlyInvesting(get)}
        onChange={(value) => write([{ path: MONTHLY_INVESTING.path, value }])}
        min={0}
        floor={MONTHLY_FLOOR}
      />
      {!auto && (
        <div className="-mt-1.5 flex justify-end">
          <TextButton onClick={() => write([{ path: MONTHLY_INVESTING.path, value: null }])} aria-label={`Each month: back to ${autoLabel(monthlyInvestingAuto(get))}`} className="-mr-1 font-mono">
            {autoLabel(monthlyInvestingAuto(get))}
          </TextButton>
        </div>
      )}
      {auto && timing.length > 0 && (
        <div className="-mt-1.5">
          <div className="flex justify-end">
            <TextButton aria-expanded={timingOpen} onClick={() => setTimingOpen(!timingOpen)} className="-mr-1">
              {timingOpen ? 'Timing: done' : 'Timing'}
            </TextButton>
          </div>
          {timingOpen && (
            <div className="panel-open space-y-2 pb-2">
              {timing.map((spec) => (
                <div key={spec.path}>
                  <div className="pb-1 text-row">{spec.label}</div>
                  <ChoiceChips spec={spec} get={get} write={write} />
                </div>
              ))}
            </div>
          )}
        </div>
      )}
      <MoneySliderRow
        labelWidth="wide"
        name="pay"
        label="Pay a year"
        value={payAYear(get)}
        onChange={(value) => write(payAYearWrites(get, value))}
        min={0}
        floor={PAY_FLOOR}
        step={1000}
      />
      {mathLines && <MathPanel open={showMath} lines={mathLines} />}
    </FlowStep>
  );
}
