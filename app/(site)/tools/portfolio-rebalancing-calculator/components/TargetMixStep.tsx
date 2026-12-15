'use client';

import React, { useState } from 'react';
import { FlowStep, MathPanel, SliderRow } from '@/components/flow';
import { SelectInput } from '@/components/shared/inputs/SelectInput';
import { Input } from '@/components/ui/input';
import type { AssetClass } from '@/lib/calculations/portfolioRebalancing';
import { TARGET_PRESET_CHIPS, type AddableClass, type TargetSlider } from '@/lib/calculators/portfolio/targets';
import { targetsSumLine, targetsTotal } from '@/lib/calculators/portfolio/traceLines';
import { formatPercent } from '@/lib/format';
import type { TargetMixPreset } from '@/lib/profile/types';
import { cn } from '@/lib/utils';
import { AddLink, Chip, FIELD, TextButton } from '@/components/flow';

export interface TargetMixStepProps {
  mix: TargetMixPreset;
  sliders: readonly TargetSlider[];
  /** The classes "Add class" offers (built-ins without a slider, registered custom classes without one). */
  addable: readonly AddableClass[];
  /** The engine's message while the targets do not total 100%. */
  error?: string;
  showMath: boolean;
  onPreset: (mix: TargetMixPreset) => void;
  onTarget: (assetClass: AssetClass, fraction: number) => void;
  onAddClass: (assetClass: AssetClass) => void;
  onAddCustomClass: (label: string) => void;
  onRemoveClass: (assetClass: AssetClass) => void;
}

const CUSTOM = '__custom__';

interface AddClassRowProps {
  addable: readonly AddableClass[];
  onAddClass: (assetClass: AssetClass) => void;
  onAddCustomClass: (label: string) => void;
  onDone: () => void;
}

/** The open "Add class" row: a class or Custom (with a name), Add and Done. */
function AddClassRow({ addable, onAddClass, onAddCustomClass, onDone }: AddClassRowProps) {
  const [picked, setPicked] = useState<string>(addable[0]?.assetClass ?? CUSTOM);
  const [name, setName] = useState('');
  // A class just added drops out of the list; fall back to the first one left.
  const choice = picked === CUSTOM || addable.some((c) => c.assetClass === picked) ? picked : (addable[0]?.assetClass ?? CUSTOM);
  const custom = choice === CUSTOM;
  const canAdd = !custom || name.trim() !== '';

  const add = () => {
    if (!canAdd) return;
    if (custom) {
      onAddCustomClass(name);
      setName('');
    } else {
      onAddClass(choice);
    }
  };

  return (
    <div role="group" aria-label="Add class" className="panel-open flex flex-wrap items-center gap-2 pt-2.5">
      <SelectInput
        name="add-class"
        label=""
        ariaLabel="Class to add"
        value={choice}
        options={[...addable.map((c) => ({ value: c.assetClass, label: c.label })), { value: CUSTOM, label: 'Custom' }]}
        onChange={setPicked}
        size="sm"
        className="w-40 space-y-0"
        selectClassName={cn(FIELD, 'py-0 pr-8 pl-2')}
      />
      {custom && (
        <Input
          aria-label="Custom class name"
          value={name}
          maxLength={40}
          onChange={(event) => setName(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === 'Enter') add();
          }}
          // On a phone the name takes its own line under the class, Add and Done.
          className={cn(FIELD, 'order-last w-auto min-w-0 basis-full px-2 sm:order-none sm:w-48 sm:basis-auto')}
        />
      )}
      <button
        type="button"
        onClick={add}
        disabled={!canAdd}
        className="inline-flex h-8 items-center rounded-lg border-2 border-ink bg-background px-3 text-row font-medium text-foreground hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:outline-hidden disabled:cursor-not-allowed disabled:opacity-50"
      >
        Add
      </button>
      <TextButton onClick={onDone}>Done</TextButton>
    </div>
  );
}

/** Step 1: the preset chips and one slider per class in use, the total (or the engine's message) on the right. */
export default function TargetMixStep({
  mix,
  sliders,
  addable,
  error,
  showMath,
  onPreset,
  onTarget,
  onAddClass,
  onAddCustomClass,
  onRemoveClass,
}: TargetMixStepProps) {
  const [adding, setAdding] = useState(false);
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
          action={
            // Every row keeps the column while the add row is open, so the sliders stay aligned.
            !adding ? undefined : slider.removable ? (
              <TextButton
                onClick={() => onRemoveClass(slider.assetClass)}
                aria-label={`Remove ${slider.label}`}
                className="w-[3.75rem] justify-end"
              >
                Remove
              </TextButton>
            ) : (
              <span aria-hidden="true" className="w-[3.75rem]" />
            )
          }
        />
      ))}
      {adding ? (
        <AddClassRow addable={addable} onAddClass={onAddClass} onAddCustomClass={onAddCustomClass} onDone={() => setAdding(false)} />
      ) : (
        <AddLink onClick={() => setAdding(true)}>+ Add class</AddLink>
      )}
      <MathPanel open={showMath} lines={[targetsSumLine(fractions, !error)]} />
    </FlowStep>
  );
}
