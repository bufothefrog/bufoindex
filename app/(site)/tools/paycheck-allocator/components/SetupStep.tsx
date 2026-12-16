'use client';

import React, { useState } from 'react';
import { Chip, FlowStep } from '@/components/flow';
import { SETUP_WAYS, setupLines, type SetupWay } from '@/lib/calculators/paycheck/payrollSetup';
import type { AllocationResult } from '@/lib/types';
import type { StageProps } from './PayStep';

export interface SetupStepProps extends StageProps {
  result: AllocationResult;
}

/** Set it up at work: automatic transfers or a split direct deposit, and the chosen way's line per account. */
export default function SetupStep({ result, ...stage }: SetupStepProps) {
  const [way, setWay] = useState<SetupWay>('transfers');
  const lines = setupLines(way, result);
  const label = SETUP_WAYS.find((option) => option.value === way)?.label;
  return (
    <FlowStep number="+2" title="Set it up at work" {...stage}>
      <div role="group" aria-label="Way to set it up" className="flex flex-wrap gap-1.5 pb-2.5">
        {SETUP_WAYS.map((option) => (
          <Chip key={option.value} pressed={way === option.value} filled={way === option.value} onClick={() => setWay(option.value)}>
            {option.label}
          </Chip>
        ))}
      </div>
      <ul aria-label={label} className="m-0 list-none border-t border-border p-0 pt-1">
        {lines.map((line) => (
          <li key={line.account} className="flex items-baseline justify-between gap-3 py-1 text-row">
            <span className="min-w-0 break-words">{line.account}</span>
            <span className="font-mono font-semibold whitespace-nowrap">{line.amount}</span>
          </li>
        ))}
      </ul>
    </FlowStep>
  );
}
