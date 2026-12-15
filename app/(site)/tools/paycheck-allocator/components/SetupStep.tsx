'use client';

import React, { useId, useState } from 'react';
import { Chip, CopyPill, FlowStep, Pill } from '@/components/flow';
import {
  AUTOMATION_TIERS,
  payrollSetup,
  setupText,
  type AutomationTier,
} from '@/lib/calculators/paycheck/payrollSetup';
import type { AllocationResult, PaycheckProfile } from '@/lib/types';
import { cn } from '@/lib/utils';

export interface SetupStepProps {
  result: AllocationResult;
  /** The engine inputs the result was run on. */
  inputs: PaycheckProfile;
}

/** Step 7: closed until opened; then the three automation levels and the chosen level's lines. */
export default function SetupStep({ result, inputs }: SetupStepProps) {
  const [open, setOpen] = useState(false);
  const [tier, setTier] = useState<AutomationTier>('intermediate');
  const bodyId = useId();
  const instructions = payrollSetup(tier, result, inputs);

  const right = (
    <span className="flex items-center gap-2">
      {open && <CopyPill text={setupText(instructions)} />}
      <Pill aria-expanded={open} aria-controls={open ? bodyId : undefined} onClick={() => setOpen(!open)}>
        {open ? 'Close' : 'Open'}
      </Pill>
    </span>
  );

  return (
    <FlowStep number={7} title="Set it up at work" right={right}>
      {open && (
        <div id={bodyId} className="panel-open">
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
        </div>
      )}
    </FlowStep>
  );
}
