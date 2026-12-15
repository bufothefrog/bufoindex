'use client';

import React, { useRef, useState } from 'react';
import { X } from 'lucide-react';
import { FlowStep, MathPanel, type MathLine } from '@/components/flow';
import { SelectInput } from '@/components/shared/inputs/SelectInput';
import { Input } from '@/components/ui/input';
import { NumberInput } from '@/components/ui/inputs';
import { TickerCombobox, type TickerOption } from '@/components/ui/inputs/TickerCombobox';
import type { AssetClass } from '@/lib/calculations/portfolioRebalancing';
import { holdingLine } from '@/lib/calculators/portfolio/traceLines';
import { ACCOUNT_KIND_OPTIONS } from '@/lib/constants/labels';
import type { AccountKind } from '@/lib/profile/accounts';
import { cn } from '@/lib/utils';
import { AccountHeading, AddLink, FIELD, Pill, Row, TextButton } from '@/components/flow';

export interface HoldingsAccount {
  id: string;
  name: string;
  tag: string;
  holdings: readonly { id: string; ticker: string; shares: number; price: number }[];
}

export interface EditHolding {
  id: string;
  securityId: string;
  ticker: string;
  shares: number;
  price: number;
  assetClass: AssetClass;
  /** The class's name, offered in the select even when the class has no target. */
  assetClassLabel: string;
}

export interface EditAccount {
  id: string;
  /** The name every card shows (distinct across the list). */
  label: string;
  /** The typed name, '' when the kind label stands in. */
  name: string;
  kind: AccountKind;
  /** The tax type tag of the kind; null for cash. */
  tag: string | null;
  balance: number;
  holdsEmergencyFund: boolean;
  holdings: readonly EditHolding[];
}

export interface HoldingsActions {
  addAccount: (kind: AccountKind) => void;
  removeAccount: (accountId: string) => void;
  renameAccount: (accountId: string, name: string) => void;
  setKind: (accountId: string, kind: AccountKind) => void;
  setBalance: (accountId: string, balance: number) => void;
  setEmergencyFund: (accountId: string, on: boolean) => void;
  addHolding: (accountId: string) => void;
  removeHolding: (holdingId: string) => void;
  setShares: (holdingId: string, shares: number) => void;
  setPrice: (securityId: string, price: number) => void;
  setClass: (securityId: string, assetClass: AssetClass) => void;
  commitTicker: (holdingId: string, ticker: string) => void;
  linkSecurity: (holdingId: string, securityId: string) => void;
}

export interface HoldingsStepProps {
  /** Read mode: the rebalanced accounts and their holdings. */
  accounts: readonly HoldingsAccount[];
  /** Edit mode: every account in effect. */
  editAccounts: readonly EditAccount[];
  tickerOptions: readonly TickerOption[];
  /** The classes a holding may be put in: those in use, then the custom ones. */
  classOptions: readonly { value: AssetClass; label: string }[];
  /** The engine's message on the holdings, shown only while something is wrong. */
  error?: string;
  actions: HoldingsActions;
  /** The step's math (the held total); null while there is no valid run. */
  mathLines: readonly MathLine[] | null;
  showMath: boolean;
}

const KIND_CHOICES = ACCOUNT_KIND_OPTIONS.map((option) => ({ value: option.value, label: option.label }));

const TAG = 'rounded-sm border border-muted-foreground px-1.5 py-px font-mono text-badge leading-normal font-medium text-muted-foreground';

interface HoldingRowProps {
  holding: EditHolding;
  account: EditAccount;
  index: number;
  tickerOptions: readonly TickerOption[];
  classOptions: HoldingsStepProps['classOptions'];
  actions: HoldingsActions;
}

/** One holding as fields: ticker, shares x price, class and remove; two lines on a phone. */
function HoldingEditRow({ holding, account, index, tickerOptions, classOptions, actions }: HoldingRowProps) {
  const which = `${account.label} ${holding.ticker || `holding ${index + 1}`}`;
  const options = classOptions.some((o) => o.value === holding.assetClass)
    ? classOptions
    : [...classOptions, { value: holding.assetClass, label: holding.assetClassLabel }];
  return (
    <div
      data-testid={`holding-edit-${holding.id}`}
      className="grid grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)_auto_minmax(0,1.1fr)] items-center gap-x-2 gap-y-1.5 border-t border-border py-2 sm:grid-cols-[6.5rem_5.5rem_auto_6.5rem_minmax(0,1fr)_2rem]"
    >
      <TickerCombobox
        id={`ticker-${holding.id}`}
        ariaLabel={`Ticker, ${which}`}
        value={holding.ticker}
        options={[...tickerOptions]}
        currentId={holding.securityId}
        onSelectExisting={(securityId) => actions.linkSecurity(holding.id, securityId)}
        onCommitNewTicker={(ticker) => actions.commitTicker(holding.id, ticker)}
        inputClassName={cn(FIELD, 'px-2 focus:border-ink focus:ring-ink')}
        highlightClassName="bg-muted text-foreground"
      />
      <NumberInput
        name={`shares-${holding.id}`}
        label=""
        ariaLabel={`Shares, ${which}`}
        value={holding.shares}
        showZero
        onChange={(shares) => actions.setShares(holding.id, shares)}
        min={0}
        allowDecimals
        precision={4}
        size="sm"
        className="min-w-0 space-y-0"
        inputClassName={cn(FIELD, 'px-2')}
      />
      <span aria-hidden="true" className="font-mono text-row text-muted-foreground">
        x
      </span>
      <NumberInput
        name={`price-${holding.id}`}
        label=""
        ariaLabel={`Price, ${which}`}
        value={holding.price}
        showZero
        onChange={(price) => actions.setPrice(holding.securityId, price)}
        min={0}
        allowDecimals
        precision={2}
        prefix="$"
        size="sm"
        className="min-w-0 space-y-0"
        inputClassName={cn(FIELD, 'pr-2 pl-6')}
      />
      <div className="col-span-4 flex min-w-0 items-center gap-2 sm:contents">
        <SelectInput
          name={`class-${holding.id}`}
          label=""
          ariaLabel={`Asset class, ${which}`}
          value={holding.assetClass}
          options={[...options]}
          onChange={(value) => actions.setClass(holding.securityId, value as AssetClass)}
          size="sm"
          className="min-w-0 flex-1 space-y-0"
          selectClassName={cn(FIELD, 'py-0 pr-8 pl-2')}
        />
        <button
          type="button"
          aria-label={`Remove ${holding.ticker || `holding ${index + 1}`}`}
          onClick={() => actions.removeHolding(holding.id)}
          className="inline-flex h-8 w-8 flex-none items-center justify-center rounded-lg text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-hidden"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}

interface AccountEditorProps {
  account: EditAccount;
  armed: boolean;
  onArm: (armed: boolean) => void;
  tickerOptions: readonly TickerOption[];
  classOptions: HoldingsStepProps['classOptions'];
  actions: HoldingsActions;
}

/** One account in edit mode: name, kind, tag, emergency fund tick and Remove, then its holdings or its balance. */
function AccountEditor({ account, armed, onArm, tickerOptions, classOptions, actions }: AccountEditorProps) {
  const held = account.holdings.length > 0;
  const remove = () => {
    if (held && !armed) {
      onArm(true);
      return;
    }
    actions.removeAccount(account.id);
  };
  return (
    <section aria-label={`${account.label} holdings`} className="pt-3.5 pb-1">
      <div className="flex flex-wrap items-center gap-2 pb-2">
        <Input
          aria-label={`Account name, ${account.label}`}
          value={account.name}
          placeholder={account.label}
          maxLength={40}
          onChange={(event) => actions.renameAccount(account.id, event.target.value)}
          className={cn(FIELD, 'min-w-0 flex-[1_1_9rem] px-2 font-semibold')}
        />
        <SelectInput
          name={`kind-${account.id}`}
          label=""
          ariaLabel={`Account kind, ${account.label}`}
          value={account.kind}
          // An account with holdings cannot become cash (setAccountField refuses it).
          options={KIND_CHOICES.filter((option) => !held || option.value !== 'cash')}
          onChange={(kind) => actions.setKind(account.id, kind as AccountKind)}
          size="sm"
          className="order-2 w-[11.5rem] space-y-0 sm:order-none"
          selectClassName={cn(FIELD, 'py-0 pr-8 pl-2')}
        />
        {account.tag && <span className={cn(TAG, 'order-2 sm:order-none')}>{account.tag}</span>}
        {account.kind === 'brokerage' && (
          <label className="order-2 inline-flex min-h-8 sm:order-none cursor-pointer items-center gap-1.5 text-math leading-normal text-muted-foreground">
            <input
              type="checkbox"
              checked={account.holdsEmergencyFund}
              onChange={(event) => actions.setEmergencyFund(account.id, event.target.checked)}
              className="h-4 w-4 accent-ink"
            />
            Emergency fund
          </label>
        )}
        <TextButton
          onClick={remove}
          onBlur={() => onArm(false)}
          aria-label={armed ? `Remove ${account.label}? Tap again to remove it` : `Remove ${account.label}`}
          // On a phone Remove shares the name's line; from sm up it ends the row.
          className={cn('order-1 ml-auto sm:order-last', armed && 'font-semibold text-warning hover:text-warning')}
        >
          {armed ? 'Remove account?' : 'Remove'}
        </TextButton>
      </div>
      {held ? (
        account.holdings.map((holding, index) => (
          <HoldingEditRow
            key={holding.id}
            holding={holding}
            account={account}
            index={index}
            tickerOptions={tickerOptions}
            classOptions={classOptions}
            actions={actions}
          />
        ))
      ) : (
        <div className="flex items-center justify-between gap-3 border-t border-border py-2">
          <label htmlFor={`input-balance-${account.id}`} className="text-row">
            Balance
          </label>
          <NumberInput
            name={`balance-${account.id}`}
            label=""
            ariaLabel={`Balance, ${account.label}`}
            value={account.balance}
            showZero
            onChange={(balance) => actions.setBalance(account.id, balance)}
            min={0}
            allowDecimals
            precision={2}
            prefix="$"
            size="sm"
            className="w-32 space-y-0"
            inputClassName={cn(FIELD, 'pr-2 pl-6')}
          />
        </div>
      )}
      {account.kind !== 'cash' && (
        <AddLink onClick={() => actions.addHolding(account.id)} aria-label={`Add holding to ${account.label}`}>
          + Add holding
        </AddLink>
      )}
    </section>
  );
}

/** Step 2: what each rebalanced account holds; Edit turns the rows into fields in place. */
export default function HoldingsStep({
  accounts,
  editAccounts,
  tickerOptions,
  classOptions,
  error,
  actions,
  mathLines,
  showMath,
}: HoldingsStepProps) {
  const [editing, setEditing] = useState(false);
  const [armed, setArmed] = useState<string | null>(null);
  const [newKind, setNewKind] = useState<AccountKind>('brokerage');
  const pill = useRef<HTMLButtonElement>(null);
  const withHoldings = accounts.filter((a) => a.holdings.length > 0);

  const startEditing = (focusPill: boolean) => {
    setEditing(true);
    if (focusPill) requestAnimationFrame(() => pill.current?.focus());
  };

  return (
    <FlowStep
      number={2}
      title="Holdings"
      right={
        <Pill ref={pill} onClick={() => (editing ? setEditing(false) : startEditing(false))}>
          {editing ? 'Done' : 'Edit'}
        </Pill>
      }
    >
      {editing ? (
        <>
          {editAccounts.map((account) => (
            <AccountEditor
              key={account.id}
              account={account}
              armed={armed === account.id}
              onArm={(on) => setArmed(on ? account.id : null)}
              tickerOptions={tickerOptions}
              classOptions={classOptions}
              actions={actions}
            />
          ))}
          <div className={cn('flex flex-wrap items-center gap-2 pt-3', editAccounts.length > 0 && 'mt-2 border-t border-border')}>
            <SelectInput
              name="new-account-kind"
              label=""
              ariaLabel="New account kind"
              value={newKind}
              options={KIND_CHOICES}
              onChange={(kind) => setNewKind(kind as AccountKind)}
              size="sm"
              className="w-[11.5rem] space-y-0"
              selectClassName={cn(FIELD, 'py-0 pr-8 pl-2')}
            />
            <TextButton onClick={() => actions.addAccount(newKind)}>+ Add account</TextButton>
          </div>
        </>
      ) : (
        <>
          {withHoldings.length === 0 ? (
            <p className="text-row text-muted-foreground">No holdings.</p>
          ) : (
            withHoldings.map((account) => (
              <section key={account.id} aria-label={`${account.name} holdings`}>
                <AccountHeading name={account.name} tag={account.tag} />
                {account.holdings.map((h) => (
                  <Row key={h.id} label={h.ticker || <span className="text-muted-foreground">No ticker</span>}>
                    {holdingLine(h.shares, h.price)}
                  </Row>
                ))}
              </section>
            ))
          )}
          <AddLink onClick={() => startEditing(true)}>+ Add holding or account</AddLink>
        </>
      )}
      {error && (
        <p role="alert" className="mt-2 text-chip text-warning">
          {error}
        </p>
      )}
      {mathLines && <MathPanel open={showMath} lines={mathLines} />}
    </FlowStep>
  );
}
