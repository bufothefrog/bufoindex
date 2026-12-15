'use client';

import React from 'react';
import { Chip, FIELD, MoneySliderRow, SliderRow } from '@/components/flow';
import { SelectInput } from '@/components/shared/inputs/SelectInput';
import { fieldWrites, resolveOptions } from '@/lib/fields/runtime';
import type { FieldOption, FieldSpec, Get, Write } from '@/lib/fields/types';
import { cn } from '@/lib/utils';

/**
 * FieldSpec renderers in the flow pages' look: a choice field as chips, a
 * boolean as one chip, a percent or dollar field as a slider row, a select
 * field as a compact select. Each reads the profile through a Get and writes
 * through `write`.
 */

type Writer = (writes: Write[]) => void;

/** An option's value as a React key or a select value. */
export const optionKey = (value: FieldOption['value']) => String(value);

/** A number at a path, 0 when the profile holds none. */
export function num(get: Get, path: string): number {
  const value = get(path);
  return typeof value === 'number' && Number.isFinite(value) ? value : 0;
}

export interface ChoiceChipsProps {
  spec: FieldSpec;
  get: Get;
  write: Writer;
  /** The group's name for screen readers; the spec's label by default. */
  label?: string;
  /** Shorter chip text by option value, where the page draws its own ("Self" for individual). */
  labels?: Readonly<Record<string, string>>;
}

/** A field's options as chips, the current one filled; a pick also makes the spec's coupled writes. */
export function ChoiceChips({ spec, get, write, label, labels }: ChoiceChipsProps) {
  const current = get(spec.path);
  return (
    <div role="group" aria-label={label ?? spec.label} className="flex flex-wrap gap-1.5">
      {resolveOptions(spec, get).map((option) => {
        const on = option.value === current;
        return (
          <Chip key={optionKey(option.value)} pressed={on} filled={on} onClick={() => write(fieldWrites(spec, option.value, get))}>
            {labels?.[optionKey(option.value)] ?? option.label}
          </Chip>
        );
      })}
    </div>
  );
}

export interface ToggleChipProps {
  spec: FieldSpec;
  get: Get;
  write: Writer;
  /** The chip's short text; the spec's label is the accessible description. */
  children: React.ReactNode;
}

/** A boolean field as an on/off chip, filled while on. */
export function ToggleChip({ spec, get, write, children }: ToggleChipProps) {
  const on = get(spec.path) === true;
  return (
    <Chip pressed={on} filled={on} onClick={() => write([{ path: spec.path, value: !on }])}>
      {children}
    </Chip>
  );
}

export interface PercentRowProps {
  spec: FieldSpec;
  name: string;
  label: string;
  get: Get;
  write: Writer;
  /** The path written, when it is not the spec's own. */
  path?: string;
  /** The value shown while the profile holds none (a nullable field on Auto). */
  fallback?: number;
  action?: React.ReactNode;
}

/** A percent field as a slider over its own bounds; the profile stores fractions. */
export function PercentRow({ spec, name, label, get, write, path = spec.path, fallback = 0, action }: PercentRowProps) {
  // Without a step a percent field takes its precision (1 decimal by default), as the field inputs do.
  const step = spec.step !== undefined ? spec.step * 100 : 10 ** -(spec.precision ?? 1);
  const stored = get(path);
  const value = typeof stored === 'number' && Number.isFinite(stored) ? stored : fallback;
  return (
    <SliderRow
      labelWidth="wide"
      name={name}
      label={label}
      value={Number((value * 100).toFixed(4))}
      onChange={(percent) => write([{ path, value: Number((percent / 100).toFixed(6)) }])}
      min={(spec.min ?? 0) * 100}
      max={(spec.max ?? 1) * 100}
      step={step}
      suffix="%"
      action={action}
    />
  );
}

export interface MoneyRowProps {
  spec: FieldSpec;
  name: string;
  label: string;
  /** The slider's smallest max. */
  floor: number;
  get: Get;
  write: Writer;
  path?: string;
  /** The value shown while the profile holds none (a nullable field on Auto). */
  fallback?: number;
  step?: number;
}

/** A dollar field as a slider whose max grows with the amount. */
export function MoneyRow({ spec, name, label, floor, get, write, path = spec.path, fallback = 0, step }: MoneyRowProps) {
  const stored = get(path);
  const value = typeof stored === 'number' && Number.isFinite(stored) ? stored : fallback;
  return (
    <MoneySliderRow
      labelWidth="wide"
      name={name}
      label={label}
      value={value}
      onChange={(next) => write([{ path, value: next }])}
      min={spec.min ?? 0}
      floor={floor}
      step={step}
    />
  );
}

/** The options of a select-kind field, values as strings, mapped back on change. */
export function SpecSelect({ spec, get, write }: { spec: FieldSpec; get: Get; write: Writer }) {
  const options = resolveOptions(spec, get);
  const current = get(spec.path);
  const match = options.find((o) => o.value === current);
  return (
    <SelectInput
      name={`setting-${spec.path}`}
      label=""
      ariaLabel={spec.label}
      value={match ? optionKey(match.value) : ''}
      options={options.map((o) => ({ value: optionKey(o.value), label: o.label }))}
      onChange={(value) => {
        const picked = options.find((o) => optionKey(o.value) === value);
        if (picked) write([{ path: spec.path, value: picked.value }]);
      }}
      size="sm"
      className="w-full max-w-xs space-y-0"
      selectClassName={cn(FIELD, 'py-0 pr-8 pl-2')}
    />
  );
}
