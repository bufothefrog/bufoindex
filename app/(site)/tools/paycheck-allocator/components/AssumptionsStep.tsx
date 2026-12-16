'use client';

import React, { useId } from 'react';
import { Chip, FIELD, FlowStep, PanelLabel } from '@/components/flow';
import { ChoiceChips, SpecSelect } from '@/components/fields/FlowFields';
import { SelectInput } from '@/components/shared/inputs/SelectInput';
import { EXPECTED_RETIREMENT_BRACKET, OPTIMIZATION_GOAL, RISK_TOLERANCE } from '@/lib/calculators/paycheck/fields';
import { RISK_TOLERANCE_CHIPS } from '@/lib/calculators/paycheck/pageText';
import { STATE_TAX_RATES_2026 } from '@/lib/constants/states-2026';
import { FILING_STATUS, STATE } from '@/lib/fields/shared';
import type { Get, Write } from '@/lib/fields/types';
import { cn } from '@/lib/utils';
import type { DollarDisplayMode } from '@/lib/utils/displayDollars';
import type { StageProps } from './PayStep';

export interface AssumptionsStepProps extends StageProps {
  get: Get;
  write: (writes: Write[]) => void;
  dollarMode: DollarDisplayMode;
  onDollarMode: (mode: DollarDisplayMode) => void;
}

const STATE_OPTIONS = Object.entries(STATE_TAX_RATES_2026)
  .map(([code, info]) => ({ value: code, label: info.name }))
  .sort((a, b) => a.label.localeCompare(b.label));

/**
 * What-if 3: tax status and state, risk tolerance, the optimization goal,
 * the bracket in retirement, and the dollars chip (today's or future
 * dollars for In 10 years, a display preference only).
 */
export default function AssumptionsStep({ get, write, dollarMode, onDollarMode, ...stage }: AssumptionsStepProps) {
  const dollarsHint = useId();
  return (
    <FlowStep number="+3" title="Assumptions" {...stage}>
      <div className="space-y-3">
        <div>
          <PanelLabel>Tax status</PanelLabel>
          <ChoiceChips spec={FILING_STATUS} get={get} write={write} />
        </div>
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
        <div>
          <Chip aria-describedby={dollarsHint} onClick={() => onDollarMode(dollarMode === 'today' ? 'nominal' : 'today')}>
            {dollarMode === 'today' ? "Today's dollars" : 'Future dollars'}
          </Chip>
          <span id={dollarsHint} className="sr-only">
            {dollarMode === 'today' ? 'Switches In 10 years to future dollars' : "Switches In 10 years to today's dollars"}
          </span>
        </div>
      </div>
    </FlowStep>
  );
}
