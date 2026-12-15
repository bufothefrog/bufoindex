import type { FocusEvent, PointerEvent } from 'react';
import type { CalculatorId } from '@/lib/calculators/types';

/** Which calculator the pointer is over and which one has keyboard focus, each or neither. */
export interface ActiveCalculator {
  hover: CalculatorId | null;
  focus: CalculatorId | null;
}

export type SetActive = (kind: keyof ActiveCalculator, id: CalculatorId | null) => void;

/**
 * Hover and keyboard focus handlers for a tile or a flow box of `id`. A touch
 * has no hover, and a tap's focus is not :focus-visible, so nothing sticks after a tap.
 */
export function activeHandlers(id: CalculatorId, setActive: SetActive) {
  return {
    'data-calculator': id,
    onPointerEnter: (event: PointerEvent) => {
      if (event.pointerType !== 'touch') setActive('hover', id);
    },
    onPointerLeave: (event: PointerEvent) => {
      if (event.pointerType !== 'touch') setActive('hover', null);
    },
    onFocus: (event: FocusEvent<Element>) => {
      if (event.currentTarget.matches(':focus-visible')) setActive('focus', id);
    },
    onBlur: () => setActive('focus', null),
  };
}
