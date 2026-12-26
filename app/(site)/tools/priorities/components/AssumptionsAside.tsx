'use client';

import React from 'react';
import { Chip, FlowAside, PanelLabel, SliderRow } from '@/components/flow';
import type { PrioritiesLocks, PrioritiesValues } from '@/lib/calculators/priorities/inputs';
import { onTrackLabel } from '@/lib/calculators/priorities/traceLines';
import { debtWrites, matchRateWrites } from '@/lib/calculators/priorities/writes';
import { ON_TRACK_CHOICES } from '@/lib/constants/priorities';
import type { Get, Write } from '@/lib/fields/types';

export interface AssumptionsAsideProps {
  onTrackAt: number;
  setOnTrackAt: (share: number) => void;
  values: PrioritiesValues;
  locks: PrioritiesLocks;
  get: Get;
  write: (writes: Write[]) => void;
}

const pct = (fraction: number) => Number((fraction * 100).toFixed(2));
const frac = (percent: number) => Number((percent / 100).toFixed(4));

/** Off the flow: when saving counts as on track, how much the employer adds per dollar and the rate the debt costs. */
export default function AssumptionsAside({ onTrackAt, setOnTrackAt, values, locks, get, write }: AssumptionsAsideProps) {
  const matchRate = typeof get('workplace.matchPercent') === 'number' ? (get('workplace.matchPercent') as number) : 1;
  return (
    <FlowAside title="Assumptions">
      <div className="space-y-3">
        <div>
          <PanelLabel>On track when this share of runs lasts</PanelLabel>
          <div role="group" aria-label="On track at" className="flex flex-wrap gap-2">
            {ON_TRACK_CHOICES.map((choice) => (
              <Chip key={choice} pressed={onTrackAt === choice} filled={onTrackAt === choice} onClick={() => setOnTrackAt(choice)}>
                {onTrackLabel(choice)}
              </Chip>
            ))}
          </div>
        </div>
        <SliderRow
          labelWidth="wide"
          name="match-rate"
          label="Match rate"
          value={pct(matchRate)}
          onChange={(p) => write(matchRateWrites(frac(p)))}
          min={0}
          max={200}
          step={5}
          suffix="%"
        />
        <SliderRow
          labelWidth="wide"
          name="debt-rate"
          label="Debt rate"
          value={pct(values.debtRate)}
          onChange={(p) => write(debtWrites(get, { rate: frac(p) }))}
          min={7}
          max={36}
          step={0.1}
          suffix="%"
          disabled={locks.highInterestDebt || values.highInterestDebt <= 0}
        />
      </div>
    </FlowAside>
  );
}
