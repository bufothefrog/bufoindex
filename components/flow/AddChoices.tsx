'use client';

import React, { useState } from 'react';
import { FlowNext } from './FlowGuide';
import { AddLink, Chip } from './parts';

export interface AddChoicesProps {
  /** "Add account": the chips' group name; the link reads "+ Add account". */
  label: string;
  options: readonly { value: string; label: string }[];
  onAdd: (value: string) => void;
  /** Asking: the chips stay out with a done button under them, instead of behind the link. */
  asking?: boolean;
  /** The done button's words (default "No more accounts"). */
  doneLabel?: string;
  /** Pressed when the visitor has added all they have. */
  onDone?: () => void;
}

/**
 * The add chips of a list a stage asks for one item at a time. While asking,
 * the chips show at once with a done button at the stage's bottom right;
 * after it, "+ label" opens them again and a pick closes them.
 */
export function AddChoices({ label, options, onAdd, asking = false, doneLabel = 'No more accounts', onDone }: AddChoicesProps) {
  const [choosing, setChoosing] = useState(false);
  const shown = asking || choosing;
  return (
    <>
      {!asking && (
        <AddLink aria-expanded={choosing} onClick={() => setChoosing(!choosing)}>
          + {label}
        </AddLink>
      )}
      {shown && options.length > 0 && (
        <div role="group" aria-label={label} className="panel-open flex flex-wrap gap-1.5 pt-2.5">
          {options.map((option) => (
            <Chip
              key={option.value}
              onClick={() => {
                setChoosing(false);
                onAdd(option.value);
              }}
            >
              {option.label}
            </Chip>
          ))}
        </div>
      )}
      {asking && onDone && <FlowNext onClick={onDone}>{doneLabel}</FlowNext>}
    </>
  );
}

export default AddChoices;
