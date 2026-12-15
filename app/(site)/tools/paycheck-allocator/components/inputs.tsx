'use client';

import React from 'react';
import { Chip } from '@/components/flow';
import { resolveOptions } from '@/lib/fields/runtime';
import type { FieldOption, FieldSpec, Get, Write } from '@/lib/fields/types';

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
  write: (writes: Write[]) => void;
  /** The group's name for screen readers; the spec's label by default. */
  label?: string;
  /** Shorter chip text by option value, where the page draws its own ("Self" for individual). */
  labels?: Readonly<Record<string, string>>;
}

/** A field's options as chips, the current one filled. */
export function ChoiceChips({ spec, get, write, label, labels }: ChoiceChipsProps) {
  const current = get(spec.path);
  return (
    <div role="group" aria-label={label ?? spec.label} className="flex flex-wrap gap-1.5">
      {resolveOptions(spec, get).map((option) => {
        const on = option.value === current;
        return (
          <Chip key={optionKey(option.value)} pressed={on} filled={on} onClick={() => write([{ path: spec.path, value: option.value }])}>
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
  write: (writes: Write[]) => void;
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
