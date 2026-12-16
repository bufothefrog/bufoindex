'use client';

import React, { useState } from 'react';
import { AddChoices, Chip, FIELD, FlowNext, FlowStep, SliderRow, TextButton } from '@/components/flow';
import { Input } from '@/components/ui/input';
import {
  accountRows,
  addAccountWrites,
  addableKinds,
  removeAccountWrites,
  type AccountKindId,
  type AccountRow,
} from '@/lib/calculators/paycheck/accountRows';
import { CONTRIBUTION_PATH, CONTRIBUTION_TYPE_PATH } from '@/lib/calculators/paycheck/bindings';
import {
  AFTER_TAX_AVAILABLE,
  CONTRIBUTION_PERCENT,
  CONTRIBUTION_TYPE,
  DEBTS,
  HSA_COVERAGE,
  HSA_EMPLOYER_CONTRIBUTION,
  HSA_INVESTING,
  HSA_MONTHLY_CONTRIBUTION,
  IRA_ROTH_MONTHLY,
  IRA_TRADITIONAL_MONTHLY,
  MATCH_LIMIT,
  MATCH_PERCENT,
  ROTH_CONTRIBUTION_PERCENT,
} from '@/lib/calculators/paycheck/fields';
import {
  EMERGENCY_FUND_APY,
  EMERGENCY_FUND_BALANCE,
  EMERGENCY_FUND_MONTHS,
  TAXABLE_MONTHLY,
  emergencyFundHeldText,
  usesTypedEmergencyFund,
} from '@/lib/fields/shared';
import type { FieldSpec, Get, Write } from '@/lib/fields/types';
import { ChoiceChips, MoneyRow, num, PercentRow, ToggleChip } from '@/components/fields/FlowFields';
import type { StageProps } from './PayStep';

export interface HaveStepProps extends StageProps {
  get: Get;
  write: (writes: Write[]) => void;
  /** Reveals the answer; absent once it is shown. */
  onNext?: () => void;
  /** A first pass: the list started empty and the add chips show at once, with "No more accounts" in place of Next. */
  asking?: boolean;
  /** "No more accounts". */
  onDone?: () => void;
}

type Writer = (writes: Write[]) => void;

/** The dollar sliders' smallest max, per field. */
const FLOORS = {
  hsaMonthly: 1_000,
  hsaEmployer: 2_000,
  ira: 1_000,
  taxable: 2_000,
  emergency: 50_000,
  debtBalance: 50_000,
  debtPayment: 2_000,
} as const;

const CONTRIBUTION_TYPE_CHIPS = { traditional: 'Traditional', roth: 'Roth', split: 'Split' } as const;
const HSA_COVERAGE_CHIPS = { individual: 'Self', family: 'Family' } as const;

const debtSpec = (path: string): FieldSpec => DEBTS.row!.find((spec) => spec.path === path)!;

/** The fields of one open row; at most three sliders show at once (the 401(k)'s type and a debt's last two wait behind More). */
function RowFields({ row, get, write, more }: { row: AccountRow; get: Get; write: Writer; more: boolean }) {
  switch (row.kind) {
    case '401k':
      return more ? (
        <>
          <div className="flex flex-wrap gap-1.5 pb-1.5">
            <ChoiceChips spec={CONTRIBUTION_TYPE} get={get} write={write} labels={CONTRIBUTION_TYPE_CHIPS} />
          </div>
          {get(CONTRIBUTION_TYPE_PATH) === 'split' && (
            <PercentRow spec={ROTH_CONTRIBUTION_PERCENT} name="roth-part" label="Roth part" get={get} write={write} />
          )}
          <div className="flex flex-wrap gap-1.5 pt-2.5">
            <ToggleChip spec={AFTER_TAX_AVAILABLE} get={get} write={write}>
              After-tax contributions
            </ToggleChip>
          </div>
        </>
      ) : (
        <>
          <PercentRow spec={MATCH_PERCENT} name="match-rate" label="Match rate" get={get} write={write} />
          <PercentRow spec={MATCH_LIMIT} name="match-limit" label="Matched up to" get={get} write={write} />
          <PercentRow spec={CONTRIBUTION_PERCENT} name="contribution" label="You put in" get={get} write={write} path={CONTRIBUTION_PATH} />
        </>
      );
    case 'hsa':
      return (
        <>
          <div className="pb-1.5">
            <ChoiceChips spec={HSA_COVERAGE} get={get} write={write} labels={HSA_COVERAGE_CHIPS} />
          </div>
          <MoneyRow spec={HSA_MONTHLY_CONTRIBUTION} name="hsa-monthly" label="You put in a month" floor={FLOORS.hsaMonthly} get={get} write={write} />
          <MoneyRow spec={HSA_EMPLOYER_CONTRIBUTION} name="hsa-employer" label="Employer a year" floor={FLOORS.hsaEmployer} get={get} write={write} />
          <div className="flex flex-wrap gap-1.5 pt-2.5">
            <ToggleChip spec={HSA_INVESTING} get={get} write={write}>
              Invested
            </ToggleChip>
          </div>
        </>
      );
    case 'roth-ira':
      return <MoneyRow spec={IRA_ROTH_MONTHLY} name="roth-ira" label="A month" floor={FLOORS.ira} get={get} write={write} />;
    case 'traditional-ira':
      return <MoneyRow spec={IRA_TRADITIONAL_MONTHLY} name="traditional-ira" label="A month" floor={FLOORS.ira} get={get} write={write} />;
    case 'taxable':
      return <MoneyRow spec={TAXABLE_MONTHLY} name="taxable" label="A month" floor={FLOORS.taxable} get={get} write={write} />;
    case 'emergency':
      return (
        <>
          {usesTypedEmergencyFund(get) ? (
            <MoneyRow spec={EMERGENCY_FUND_BALANCE} name="emergency-balance" label="Balance" floor={FLOORS.emergency} get={get} write={write} />
          ) : (
            <p className="py-1.5 text-row">{emergencyFundHeldText(get)}</p>
          )}
          <SliderRow
            labelWidth="wide"
            name="emergency-months"
            label="Months of bills"
            value={num(get, EMERGENCY_FUND_MONTHS.path)}
            onChange={(value) => write([{ path: EMERGENCY_FUND_MONTHS.path, value }])}
            min={EMERGENCY_FUND_MONTHS.min ?? 0}
            max={EMERGENCY_FUND_MONTHS.max ?? 60}
            step={EMERGENCY_FUND_MONTHS.step ?? 1}
          />
          <PercentRow spec={EMERGENCY_FUND_APY} name="emergency-apy" label="APY" get={get} write={write} />
        </>
      );
    case 'debt': {
      const at = (field: string) => `${DEBTS.path}.${row.debtIndex}.${field}`;
      const id = `debt-${row.debtIndex}`;
      const name = get(at('name'));
      const deductible = get(at('taxDeductible')) === true;
      return more ? (
        <>
          <MoneyRow spec={debtSpec('extraPayment')} name={`${id}-extra`} label="Extra payment" floor={FLOORS.debtPayment} get={get} write={write} path={at('extraPayment')} />
          <div className="flex flex-wrap gap-1.5 pt-2.5">
            <Chip pressed={deductible} filled={deductible} onClick={() => write([{ path: at('taxDeductible'), value: !deductible }])}>
              Interest is tax-deductible
            </Chip>
          </div>
        </>
      ) : (
        <>
          <div className="pb-1.5">
            <Input
              aria-label="Debt name"
              value={typeof name === 'string' ? name : ''}
              placeholder={row.name}
              maxLength={debtSpec('name').maxLength}
              onChange={(event) => write([{ path: at('name'), value: event.target.value }])}
              className={`${FIELD} w-full px-2 sm:w-64`}
            />
          </div>
          <MoneyRow spec={debtSpec('balance')} name={`${id}-balance`} label="Balance" floor={FLOORS.debtBalance} get={get} write={write} path={at('balance')} />
          <PercentRow spec={debtSpec('interestRate')} name={`${id}-rate`} label="Rate" get={get} write={write} path={at('interestRate')} />
          <MoneyRow spec={debtSpec('minimumPayment')} name={`${id}-minimum`} label="Minimum payment" floor={FLOORS.debtPayment} get={get} write={write} path={at('minimumPayment')} />
        </>
      );
    }
  }
}

/**
 * Stage 3: one row per account or debt, its summary at the right. A tap
 * opens a row in place (one at a time) with its fields, Done and Remove;
 * the 401(k) and a debt keep their rarer fields behind More. On a first
 * pass the list starts empty and asks: the add chips show at once, each
 * pick adds a row open at $0, and "No more accounts" folds them behind
 * "+ Add account" and brings Next. Every field writes through to the profile.
 */
export default function HaveStep({ get, write, onNext, asking = false, onDone, ...stage }: HaveStepProps) {
  const [openKey, setOpenKey] = useState<string | null>(null);
  // Taxable investing and the emergency fund stay on screen at $0 once added here.
  const [added, setAdded] = useState<AccountKindId[]>([]);
  // The 401(k)'s or a debt's second page; it resets whenever another row opens.
  const [more, setMore] = useState(false);
  const open = (key: string | null) => {
    setOpenKey(key);
    setMore(false);
  };
  const rows = accountRows(get, added);
  const addable = addableKinds(rows);

  const add = (kind: AccountKindId) => {
    const { writes, key } = addAccountWrites(get, kind);
    if (kind === 'taxable' || kind === 'emergency') setAdded((kinds) => [...kinds, kind]);
    if (writes.length > 0) write(writes);
    open(key);
  };

  const remove = (row: AccountRow) => {
    setAdded((kinds) => kinds.filter((kind) => kind !== row.kind));
    write(removeAccountWrites(get, row));
    open(null);
  };

  return (
    <FlowStep number={3} title="What you have" {...stage}>
      {rows.map((row) =>
        row.key === openKey ? (
          <section key={row.key} aria-label={row.name} className="panel-open border-t border-border pt-[9px] pb-3">
            <div className="flex items-baseline justify-between gap-3 pb-1.5 font-semibold">
              <span className="min-w-0 break-words">{row.name}</span>
              <TextButton onClick={() => open(null)} className="-my-2 -mr-1 font-normal">
                Done
              </TextButton>
            </div>
            <RowFields row={row} get={get} write={write} more={more} />
            {(row.removable || row.kind === 'debt' || row.kind === '401k') && (
              <div className="-mb-2 flex items-center justify-between gap-3">
                {row.kind === 'debt' || row.kind === '401k' ? (
                  <TextButton onClick={() => setMore(!more)} className="-ml-1">
                    {more ? 'Back' : 'More'}
                  </TextButton>
                ) : (
                  <span />
                )}
                {row.removable && (
                  <TextButton onClick={() => remove(row)} aria-label={`Remove ${row.name}`} className="-mr-1">
                    Remove
                  </TextButton>
                )}
              </div>
            )}
          </section>
        ) : (
          <button
            key={row.key}
            type="button"
            aria-expanded={false}
            onClick={() => open(row.key)}
            className="flex w-full items-baseline justify-between gap-3 border-t border-border py-[9px] text-left hover:bg-muted/50 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-hidden"
          >
            <span className="min-w-0 font-semibold break-words">{row.name}</span>
            <span className="min-w-0 text-right font-mono text-chip text-muted-foreground sm:text-math">{row.summary}</span>
          </button>
        )
      )}
      <AddChoices
        label="Add account"
        options={addable.map((option) => ({ value: option.kind, label: option.label }))}
        onAdd={(kind) => add(kind as AccountKindId)}
        asking={asking}
        onDone={onDone}
      />
      {onNext && !asking && <FlowNext onClick={onNext} />}
    </FlowStep>
  );
}
