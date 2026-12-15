'use client';

import React, { useId } from 'react';
import { Chip, FIELD, PanelLabel, SettingChips, SliderRow } from '@/components/flow';
import { ChoiceChips, SpecSelect } from '@/components/fields/FlowFields';
import { SelectInput } from '@/components/shared/inputs/SelectInput';
import {
  EXPECTED_RETIREMENT_BRACKET,
  OPTIMIZATION_GOAL,
  RISK_TOLERANCE,
} from '@/lib/calculators/paycheck/fields';
import { ageChipLabel, frequencyChipLabel, RISK_TOLERANCE_CHIPS, taxChipLabel } from '@/lib/calculators/paycheck/pageText';
import { STATE_TAX_RATES_2026 } from '@/lib/constants/states-2026';
import { AGE, FILING_STATUS, PAY_FREQUENCY, STATE } from '@/lib/fields/shared';
import type { Get, Write } from '@/lib/fields/types';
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

/**
 * The setting chips under the title (SettingChips): pay frequency, filing
 * status and state, age and the assumptions each open one panel. The dollars
 * chip switches today's and future dollars, a display preference only.
 */
export default function Settings({ get, write, dollarMode, onDollarMode }: SettingsProps) {
  const dollarsHint = useId();
  return (
    <SettingChips
      panels={[
        {
          id: 'frequency',
          chip: frequencyChipLabel(get),
          name: 'Pay frequency',
          content: () => <ChoiceChips spec={PAY_FREQUENCY} get={get} write={write} />,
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
          id: 'assumptions',
          chip: 'Assumptions',
          name: 'Assumptions',
          content: () => (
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
          ),
        },
      ]}
      after={
        <>
          <Chip aria-describedby={dollarsHint} onClick={() => onDollarMode(dollarMode === 'today' ? 'nominal' : 'today')}>
            {dollarMode === 'today' ? "Today's dollars" : 'Future dollars'}
          </Chip>
          <span id={dollarsHint} className="sr-only">
            {dollarMode === 'today' ? 'Switches step 6 to future dollars' : "Switches step 6 to today's dollars"}
          </span>
        </>
      }
    />
  );
}
