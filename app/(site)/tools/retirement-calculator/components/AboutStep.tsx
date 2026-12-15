'use client';

import React, { useState } from 'react';
import { FlowNext, FlowStep, MathPanel, MoneySliderRow, PanelLabel, TextButton, type MathLine } from '@/components/flow';
import { ChoiceChips } from '@/components/fields/FlowFields';
import { IRA_ROTH_TIMING, IRA_TRADITIONAL_TIMING, TAXABLE_TIMING } from '@/lib/calculators/retirement/fields';
import { autoLabel, payAYear, payAYearWrites } from '@/lib/calculators/retirement/pageText';
import { FILING_STATUS, MONTHLY_INVESTING } from '@/lib/fields/shared';
import type { Get, Write } from '@/lib/fields/types';
import { monthlyInvesting, monthlyInvestingAuto } from '@/lib/profile/accounts';
import type { StageProps } from './GoalStep';

export interface AboutStepProps extends StageProps {
  get: Get;
  write: (writes: Write[]) => void;
  mathLines: readonly MathLine[] | null;
  showMath: boolean;
  /** Shown while this is the last stage revealed. */
  onNext?: () => void;
}

const MONTHLY_FLOOR = 4_000;
const PAY_FLOOR = 250_000;
const TIMING = [IRA_TRADITIONAL_TIMING, IRA_ROTH_TIMING, TAXABLE_TIMING] as const;

/**
 * Stage 2: the pay a year, the monthly saving and the filing status. Monthly
 * saving is Auto (the sum of the contributions) until moved; a text button
 * goes back to Auto, and on Auto a second one opens the once-a-year timing of
 * the IRA and taxable parts.
 */
export default function AboutStep({ get, write, mathLines, showMath, onNext, ...stage }: AboutStepProps) {
  const [timingOpen, setTimingOpen] = useState(false);
  const auto = get(MONTHLY_INVESTING.path) === null;
  const timing = TIMING.filter((spec) => spec.visibleWhen?.(get) ?? true);
  return (
    <FlowStep number={2} title="About you" {...stage}>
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
          <TextButton
            onClick={() => write([{ path: MONTHLY_INVESTING.path, value: null }])}
            aria-label={`Each month: back to ${autoLabel(monthlyInvestingAuto(get))}`}
            className="-mr-1 font-mono"
          >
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
      <div className="py-1.5">
        <PanelLabel>Tax status</PanelLabel>
        <ChoiceChips spec={FILING_STATUS} get={get} write={write} label="Tax status" />
      </div>
      {mathLines && <MathPanel open={showMath} lines={mathLines} />}
      {onNext && <FlowNext onClick={onNext} />}
    </FlowStep>
  );
}
