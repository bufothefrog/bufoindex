'use client';

import React, { useEffect, useId, useRef, useState } from 'react';
import { Chip, FIELD, SliderRow } from '@/components/flow';
import { ChoiceChips, optionKey } from './inputs';
import { SelectInput } from '@/components/shared/inputs/SelectInput';
import {
  EXPECTED_RETIREMENT_BRACKET,
  OPTIMIZATION_GOAL,
  RISK_TOLERANCE,
} from '@/lib/calculators/paycheck/fields';
import { ageChipLabel, frequencyChipLabel, RISK_TOLERANCE_CHIPS, taxChipLabel } from '@/lib/calculators/paycheck/pageText';
import { STATE_TAX_RATES_2026 } from '@/lib/constants/states-2026';
import { AGE, FILING_STATUS, PAY_FREQUENCY, STATE } from '@/lib/fields/shared';
import { resolveOptions } from '@/lib/fields/runtime';
import type { FieldSpec, Get, Write } from '@/lib/fields/types';
import { cn } from '@/lib/utils';
import type { DollarDisplayMode } from '@/lib/utils/displayDollars';

export interface SettingsProps {
  get: Get;
  write: (writes: Write[]) => void;
  dollarMode: DollarDisplayMode;
  onDollarMode: (mode: DollarDisplayMode) => void;
}

type PanelId = 'frequency' | 'tax' | 'age' | 'assumptions';

const STATE_OPTIONS = Object.entries(STATE_TAX_RATES_2026)
  .map(([code, info]) => ({ value: code, label: info.name }))
  .sort((a, b) => a.label.localeCompare(b.label));

/** A small label over a group of chips or a select inside a panel. */
function PanelLabel({ children }: { children: React.ReactNode }) {
  return <div className="pb-1.5 text-row">{children}</div>;
}

/** The options of a select-kind field, values as strings, mapped back on change. */
function SpecSelect({ spec, get, write }: { spec: FieldSpec; get: Get; write: (writes: Write[]) => void }) {
  const options = resolveOptions(spec, get);
  const current = get(spec.path);
  const match = options.find((o) => o.value === current);
  return (
    <SelectInput
      name={`setting-${spec.path}`}
      label=""
      ariaLabel={spec.label}
      value={match ? optionKey(match.value) : ''}
      options={options.map((o) => ({ value: optionKey(o.value), label: o.label }))}
      onChange={(value) => {
        const picked = options.find((o) => optionKey(o.value) === value);
        if (picked) write([{ path: spec.path, value: picked.value }]);
      }}
      size="sm"
      className="w-full max-w-xs space-y-0"
      selectClassName={cn(FIELD, 'py-0 pr-8 pl-2')}
    />
  );
}

/**
 * The setting chips under the title. A chip opens one panel under the row
 * with its fields (one at a time; the open chip is filled; Escape or a
 * second tap closes it). The dollars chip switches today's and future
 * dollars, a display preference only.
 */
export default function Settings({ get, write, dollarMode, onDollarMode }: SettingsProps) {
  const [open, setOpen] = useState<PanelId | null>(null);
  const panelId = useId();
  const dollarsHint = useId();
  const row = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      // An open select or peek handles its own Escape first.
      if (event.defaultPrevented) return;
      setOpen(null);
      row.current?.querySelector<HTMLButtonElement>(`[data-panel="${open}"] button`)?.focus();
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [open]);

  const chip = (id: PanelId, label: string) => (
    <PanelChip id={id} label={label} open={open === id} panelId={panelId} onToggle={() => setOpen(open === id ? null : id)} />
  );

  return (
    <>
      <div ref={row} role="group" aria-label="Settings" className="mt-3.5 mb-6 flex flex-wrap gap-2">
        {chip('frequency', frequencyChipLabel(get))}
        {chip('tax', taxChipLabel(get))}
        {chip('age', ageChipLabel(get))}
        {chip('assumptions', 'Assumptions')}
        <Chip aria-describedby={dollarsHint} onClick={() => onDollarMode(dollarMode === 'today' ? 'nominal' : 'today')}>
          {dollarMode === 'today' ? "Today's dollars" : 'Future dollars'}
        </Chip>
        <span id={dollarsHint} className="sr-only">
          {dollarMode === 'today' ? 'Switches step 6 to future dollars' : "Switches step 6 to today's dollars"}
        </span>
      </div>
      {open && (
        <div
          id={panelId}
          role="region"
          aria-label={open === 'frequency' ? 'Pay frequency' : open === 'tax' ? 'Filing status and state' : open === 'age' ? 'Age' : 'Assumptions'}
          className="-mt-3 mb-6 max-w-[720px] space-y-3 rounded-lg border-2 border-ink px-5 py-4"
        >
          {open === 'frequency' && <ChoiceChips spec={PAY_FREQUENCY} get={get} write={write} />}
          {open === 'tax' && (
            <>
              <ChoiceChips spec={FILING_STATUS} get={get} write={write} />
              <SelectInput
                name="setting-state"
                label=""
                ariaLabel={STATE.label}
                value={String(get(STATE.path) ?? '')}
                options={STATE_OPTIONS}
                onChange={(value) => write([{ path: STATE.path, value }])}
                size="sm"
                className="w-full max-w-xs space-y-0"
                selectClassName={cn(FIELD, 'py-0 pr-8 pl-2')}
              />
            </>
          )}
          {open === 'age' && (
            <SliderRow
              labelWidth="wide"
              name="setting-age"
              label="Age"
              value={Number(get(AGE.path) ?? AGE.min)}
              onChange={(value) => write([{ path: AGE.path, value }])}
              min={AGE.min ?? 0}
              max={AGE.max ?? 100}
              step={AGE.step ?? 1}
            />
          )}
          {open === 'assumptions' && (
            <>
              <div>
                <PanelLabel>Risk tolerance</PanelLabel>
                <ChoiceChips spec={RISK_TOLERANCE} get={get} write={write} labels={RISK_TOLERANCE_CHIPS} />
              </div>
              <div>
                <PanelLabel>Optimization goal</PanelLabel>
                <ChoiceChips spec={OPTIMIZATION_GOAL} get={get} write={write} />
              </div>
              <div>
                <PanelLabel>Tax bracket in retirement</PanelLabel>
                <SpecSelect spec={EXPECTED_RETIREMENT_BRACKET} get={get} write={write} />
              </div>
            </>
          )}
        </div>
      )}
    </>
  );
}

interface PanelChipProps {
  id: PanelId;
  label: string;
  open: boolean;
  panelId: string;
  onToggle: () => void;
}

/** A setting chip that opens its panel: filled while open, aria-expanded says so. */
function PanelChip({ id, label, open, panelId, onToggle }: PanelChipProps) {
  return (
    <span data-panel={id} className="contents">
      <Chip aria-expanded={open} aria-controls={open ? panelId : undefined} filled={open} onClick={onToggle}>
        {label}
      </Chip>
    </span>
  );
}
