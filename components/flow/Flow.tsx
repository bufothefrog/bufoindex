'use client';

import React, { useEffect, useLayoutEffect, useRef } from 'react';
import { cn } from '@/lib/utils';
import { applyCascade, itemOf } from './flowCascade';
import { FLOW_PULSE_MS, motionMs, useFlowPulse } from './useFlowPulse';

export interface FlowProps {
  /** FlowStep and FlowWire items, in reading order. */
  children: React.ReactNode;
  /** Names the list for screen readers, e.g. "Rebalancing steps". */
  'aria-label'?: string;
  /** The page's latest result: each new one makes the wires flow again for a moment, from the step just edited down. */
  pulse?: unknown;
  className?: string;
}

/** How long an edit inside a step stays the source of the next pulse. */
export const EDIT_WINDOW_MS = 5000;
const FLOW_CYCLE_MS = 1000;
const FLOW_STAGGER_MS = 150;

/** Keys that move focus or close something rather than edit. */
const NOT_EDITS = new Set(['Tab', 'Shift', 'Escape', 'Alt', 'Control', 'Meta']);

/** A calculator laid out as numbered steps joined by wires: an ordered list. */
export function Flow({ children, className, pulse, 'aria-label': ariaLabel }: FlowProps) {
  const flowing = useFlowPulse(pulse);
  const list = useRef<HTMLOListElement>(null);
  const edit = useRef<{ step: Element; at: number } | null>(null);
  const mounted = useRef(false);

  // Remembers the step the visitor last edited: a typed or chosen value, a chip, a slider.
  useEffect(() => {
    const node = list.current;
    if (!node) return;
    const mark = (event: Event) => {
      const target = event.target instanceof Element ? event.target : null;
      if (!target) return;
      if (event.type === 'click' && target.closest('[aria-expanded]')) return;
      if ((event.type === 'pointerdown' || event.type === 'keydown') && !target.closest('[data-slider]')) return;
      if (event instanceof KeyboardEvent && NOT_EDITS.has(event.key)) return;
      const step = itemOf(node, target);
      if (step) edit.current = { step, at: Date.now() };
    };
    const types = ['input', 'change', 'click', 'pointerdown', 'keydown'];
    types.forEach((type) => node.addEventListener(type, mark, true));
    return () => types.forEach((type) => node.removeEventListener(type, mark, true));
  }, []);

  useLayoutEffect(() => {
    if (!mounted.current) {
      mounted.current = true;
      return;
    }
    const node = list.current;
    if (!node) return;
    const recent = edit.current && Date.now() - edit.current.at < EDIT_WINDOW_MS ? edit.current.step : null;
    edit.current = null;
    applyCascade(node, recent, {
      staggerMs: motionMs('--motion-flow-stagger', FLOW_STAGGER_MS),
      cycleMs: motionMs('--motion-flow-cycle', FLOW_CYCLE_MS),
      pulseMs: motionMs('--motion-flow-pulse', FLOW_PULSE_MS),
    });
  }, [pulse]);

  return (
    <ol
      ref={list}
      aria-label={ariaLabel}
      data-flowing={flowing}
      className={cn('group/flow m-0 flex list-none flex-col p-0', className)}
    >
      {children}
    </ol>
  );
}

export default Flow;
