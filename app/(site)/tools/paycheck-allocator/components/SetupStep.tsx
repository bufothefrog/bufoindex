'use client';

import React, { useState } from 'react';
import { Chip, FlowStep } from '@/components/flow';
import { AUTOMATION_TIERS, payrollSetup, type AutomationTier } from '@/lib/calculators/paycheck/payrollSetup';
import type { AllocationResult, PaycheckProfile } from '@/lib/types';
import { cn } from '@/lib/utils';
import type { StageProps } from './PayStep';

export interface SetupStepProps extends StageProps {
  result: AllocationResult;
  /** The engine inputs the result was run on. */
  inputs: PaycheckProfile;
}

/** What-if 2: the three automation levels and the chosen level's lines. */
export default function SetupStep({ result, inputs, ...stage }: SetupStepProps) {
  const [tier, setTier] = useState<AutomationTier>('intermediate');
  const instructions = payrollSetup(tier, result, inputs);
  return (
    <FlowStep number="+2" title="Set it up at work" {...stage}>
      <div role="group" aria-label="Automation level" className="flex flex-wrap gap-1.5 pb-2.5">
        {AUTOMATION_TIERS.map((option) => (
          <Chip key={option.value} pressed={tier === option.value} filled={tier === option.value} onClick={() => setTier(option.value)}>
            {option.label}
          </Chip>
        ))}
      </div>
      <ul aria-label={instructions.title} className="m-0 list-none border-t border-border p-0 pt-2 font-mono text-chip leading-[1.9] sm:text-math">
        {instructions.setup.map((line, index) =>
          line.kind === 'gap' ? (
            <li key={index} aria-hidden="true" className="h-2" />
          ) : (
            <li key={index} className={cn('break-words', line.kind === 'item' && 'pl-4')}>
              {line.kind === 'item' ? `- ${line.text}` : line.text}
            </li>
          )
        )}
      </ul>
    </FlowStep>
  );
}
