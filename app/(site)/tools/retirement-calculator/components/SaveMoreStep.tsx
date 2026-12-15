'use client';

import React, { useState } from 'react';
import { FlowStep, MathPanel, Pill } from '@/components/flow';
import SavingsRateChart from './SavingsRateChart';
import { savingsRateLines, savingsRateMarkers, type SavingsRateMarkerInputs } from './savingsRateMarkers';

export interface SaveMoreStepProps {
  inputs: SavingsRateMarkerInputs;
  showMath: boolean;
}

/** Step 7: closed behind Open; opened in place, the savings rate each retirement age needs. */
export default function SaveMoreStep({ inputs, showMath }: SaveMoreStepProps) {
  const [open, setOpen] = useState(false);
  return (
    <FlowStep
      number={7}
      title="If I save more or less"
      right={
        <Pill aria-expanded={open} onClick={() => setOpen(!open)}>
          {open ? 'Close' : 'Open'}
        </Pill>
      }
    >
      {open && (
        <>
          <SavingsRateChart inputs={inputs} />
          <MathPanel open={showMath} lines={savingsRateLines(savingsRateMarkers(inputs))} />
        </>
      )}
    </FlowStep>
  );
}
