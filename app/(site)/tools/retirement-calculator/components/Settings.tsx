'use client';

import React, { useId } from 'react';
import { Chip, FIELD, PanelLabel, SettingChips, SliderRow, TextButton } from '@/components/flow';
import { ChoiceChips, PercentRow } from '@/components/fields/FlowFields';
import { SelectInput } from '@/components/shared/inputs/SelectInput';
import {
  ACCUMULATION_RETURN,
  EFFECTIVE_TAX_RATE,
  HEALTHCARE_COST_MULTIPLIER,
  INFLATION_RATE,
  RETIREMENT_RETURN,
  RISK_PROFILE,
  VOLATILITY,
} from '@/lib/calculators/retirement/fields';
import { ageChipLabel, dollarsChipLabel, taxChipLabel } from '@/lib/calculators/retirement/pageText';
import { STATE_TAX_RATES_2026 } from '@/lib/constants/states-2026';
import { AGE, FILING_STATUS, STATE } from '@/lib/fields/shared';
import type { FieldSpec, Get, Write } from '@/lib/fields/types';
import { cn } from '@/lib/utils';
import type { DollarDisplayMode } from '@/lib/utils/displayDollars';

export interface SettingsProps {
  get: Get;
  write: (writes: Write[]) => void;
  dollarMode: DollarDisplayMode;
  onDollarMode: (mode: DollarDisplayMode) => void;
}

const STATE_OPTIONS = Object.entries(STATE_TAX_RATES_2026)
  .map(([code, info]) => ({ value: code, label: info.name }))
  .sort((a, b) => a.label.localeCompare(b.label));

const RISK_CHIPS = { tdf: 'Target-date fund', custom: 'Custom' } as const;

const visible = (spec: FieldSpec, get: Get) => spec.visibleWhen?.(get) ?? true;

/** The assumptions panel: the risk profile, the custom returns while Custom, inflation, the tax rate and healthcare. */
function Assumptions({ get, write }: Pick<SettingsProps, 'get' | 'write'>) {
  const taxAuto = get(EFFECTIVE_TAX_RATE.path) === null;
  const estimate = EFFECTIVE_TAX_RATE.nullable?.overrideDefault;
  const taxFallback = typeof estimate === 'function' ? estimate(get) : 0;
  const multiplier = get(HEALTHCARE_COST_MULTIPLIER.path);
  return (
    <>
      <div>
        <PanelLabel>Risk profile</PanelLabel>
        <ChoiceChips spec={RISK_PROFILE} get={get} write={write} labels={RISK_CHIPS} />
      </div>
      <div>
        {visible(ACCUMULATION_RETURN, get) && (
          <PercentRow spec={ACCUMULATION_RETURN} name="accumulation-return" label="Return saving" get={get} write={write} />
        )}
        {visible(RETIREMENT_RETURN, get) && (
          <PercentRow spec={RETIREMENT_RETURN} name="retirement-return" label="Return retired" get={get} write={write} />
        )}
        {visible(VOLATILITY, get) && <PercentRow spec={VOLATILITY} name="volatility" label="Volatility" get={get} write={write} />}
        <PercentRow spec={INFLATION_RATE} name="inflation" label="Inflation" get={get} write={write} />
        <PercentRow
          spec={EFFECTIVE_TAX_RATE}
          name="tax-rate"
          label="Tax rate"
          get={get}
          write={write}
          fallback={typeof taxFallback === 'number' ? taxFallback : 0}
          action={
            taxAuto ? (
              <span className="w-9 text-right font-mono text-badge text-muted-foreground">auto</span>
            ) : (
              <TextButton onClick={() => write([{ path: EFFECTIVE_TAX_RATE.path, value: null }])} aria-label="Tax rate: back to auto" className="-mr-1 w-9 justify-end">
                Auto
              </TextButton>
            )
          }
        />
        <SliderRow
          labelWidth="wide"
          name="healthcare-multiplier"
          label="Healthcare"
          value={typeof multiplier === 'number' ? multiplier : 1}
          onChange={(value) => write([{ path: HEALTHCARE_COST_MULTIPLIER.path, value }])}
          min={HEALTHCARE_COST_MULTIPLIER.min ?? 0.5}
          max={HEALTHCARE_COST_MULTIPLIER.max ?? 3}
          step={HEALTHCARE_COST_MULTIPLIER.step ?? 0.1}
          suffix="x"
        />
      </div>
    </>
  );
}

/**
 * The setting chips under the title: age, filing status and state, the
 * assumptions, and the dollars chip, which switches today's and future
 * dollars (a display preference only).
 */
export default function Settings({ get, write, dollarMode, onDollarMode }: SettingsProps) {
  const dollarsHint = useId();
  return (
    <SettingChips
      panels={[
        {
          id: 'age',
          chip: ageChipLabel(get),
          name: 'Age',
          content: () => (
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
          ),
        },
        {
          id: 'tax',
          chip: taxChipLabel(get),
          name: 'Filing status and state',
          content: () => (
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
          ),
        },
        { id: 'assumptions', chip: 'Assumptions', name: 'Assumptions', content: () => <Assumptions get={get} write={write} /> },
      ]}
      after={
        <>
          <Chip aria-describedby={dollarsHint} onClick={() => onDollarMode(dollarMode === 'today' ? 'nominal' : 'today')}>
            {dollarsChipLabel(dollarMode)}
          </Chip>
          <span id={dollarsHint} className="sr-only">
            {dollarMode === 'today' ? 'Switches the page to future dollars' : "Switches the page to today's dollars"}
          </span>
        </>
      }
    />
  );
}
