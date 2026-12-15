'use client';

import React from 'react';
import { cn } from '@/lib/utils';
import { MathLines, type MathLine } from './MathLines';
import { usePanelOpen } from './motion';

export interface MathPanelProps {
  /** Rendered only while true (the Show math switch). */
  open: boolean;
  lines: readonly MathLine[];
  /** Lets a ShowMathToggle point at the panel with aria-controls. */
  id?: string;
  className?: string;
}

/** The math under a step, in mono below a dashed rule. It shows what it is given and computes nothing. */
export function MathPanel({ open, lines, id, className }: MathPanelProps) {
  const opening = usePanelOpen(open);
  if (!open) return null;
  return (
    <div
      id={id}
      data-testid="math-panel"
      className={cn(
        'mt-3.5 overflow-x-auto border-t border-dashed border-ink pt-3 font-mono text-chip leading-[1.9] sm:text-math',
        opening,
        className
      )}
    >
      <MathLines lines={lines} />
    </div>
  );
}

export default MathPanel;
