import React from 'react';
import { FlowStep, MathPanel, SliderRow } from '@/components/flow';
import type { AssetClass } from '@/lib/calculations/portfolioRebalancing';
import { TARGET_PRESET_CHIPS, type TargetSlider } from '@/lib/calculators/portfolio/targets';
import { targetsSumLine, targetsTotal } from '@/lib/calculators/portfolio/traceLines';
import { formatPercent } from '@/lib/format';
import type { TargetMixPreset } from '@/lib/profile/types';
import { Chip } from './parts';

export interface TargetMixStepProps {
  mix: TargetMixPreset;
  sliders: readonly TargetSlider[];
  /** The engine's message while the targets do not total 100%. */
  error?: string;
  showMath: boolean;
  onPreset: (mix: TargetMixPreset) => void;
  onTarget: (assetClass: AssetClass, fraction: number) => void;
}

/** Step 1: the preset chips and one slider per class in use, the total (or the engine's message) on the right. */
export default function TargetMixStep({ mix, sliders, error, showMath, onPreset, onTarget }: TargetMixStepProps) {
  const fractions = sliders.map((s) => s.fraction);
  const right = error ? (
    <span role="alert" className="text-chip text-warning">
      {error}
    </span>
  ) : (
    <span className="font-mono text-math leading-normal">{formatPercent(targetsTotal(fractions))}</span>
  );

  return (
    <FlowStep number={1} title="Target mix" right={right}>
      <div role="group" aria-label="Target mix presets" className="mb-2.5 flex flex-wrap gap-1.5">
        {TARGET_PRESET_CHIPS.map((chip) => (
          <Chip key={chip.value} pressed={mix === chip.value} filled={mix === chip.value} onClick={() => onPreset(chip.value)}>
            {chip.label}
          </Chip>
        ))}
      </div>
      {sliders.map((slider) => (
        <SliderRow
          key={slider.assetClass}
          name={`target-${slider.assetClass}`}
          label={slider.label}
          value={Number((slider.fraction * 100).toFixed(1))}
          onChange={(percent) => onTarget(slider.assetClass, percent / 100)}
          min={0}
          max={100}
          suffix="%"
        />
      ))}
      <MathPanel open={showMath} lines={[targetsSumLine(fractions, !error)]} />
    </FlowStep>
  );
}
