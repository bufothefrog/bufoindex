'use client';

import React from 'react';
import { Chip, FlowAside, PanelLabel, SliderRow } from '@/components/flow';
import { onTrackLabel } from '@/lib/calculators/priorities/traceLines';
import type { PrioritiesValues } from '@/lib/calculators/priorities/inputs';
import { ON_TRACK_CHOICES } from '@/lib/constants/priorities';

export interface AssumptionsAsideProps {
  values: PrioritiesValues;
  set: (patch: Partial<PrioritiesValues>) => void;
}

const pct = (fraction: number) => Number((fraction * 100).toFixed(2));

/** Off the flow: when saving counts as on track, the age the plan retires at and the rate the debt costs. */
export default function AssumptionsAside({ values, set }: AssumptionsAsideProps) {
  return (
    <FlowAside title="Assumptions">
      <div className="space-y-3">
        <div>
          <PanelLabel>On track when this share of runs lasts</PanelLabel>
          <div role="group" aria-label="On track at" className="flex flex-wrap gap-2">
            {ON_TRACK_CHOICES.map((choice) => (
              <Chip key={choice} pressed={values.onTrackAt === choice} filled={values.onTrackAt === choice} onClick={() => set({ onTrackAt: choice })}>
                {onTrackLabel(choice)}
              </Chip>
            ))}
          </div>
        </div>
        <SliderRow labelWidth="wide" name="retire-at" label="Retire at" value={values.retireAt} onChange={(retireAt) => set({ retireAt })} min={40} max={80} step={1} />
        <SliderRow
          labelWidth="wide"
          name="debt-rate"
          label="Debt rate"
          value={pct(values.debtRate)}
          onChange={(p) => set({ debtRate: Number((p / 100).toFixed(4)) })}
          min={7}
          max={36}
          step={0.1}
          suffix="%"
        />
      </div>
    </FlowAside>
  );
}
