'use client';

import { useEffect, useState } from 'react';

/** The run lengths when the stylesheet cannot be read (tests, the server). */
export const FLOW_LOAD_MS = 4000;
export const FLOW_PULSE_MS = 2000;

/** A duration custom property of the root ("4s", "2000ms") in milliseconds, or the fallback. */
export function motionMs(name: string, fallback: number): number {
  if (typeof window === 'undefined') return fallback;
  const raw = window.getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  const match = /^(\d+(?:\.\d+)?)(ms|s)$/.exec(raw);
  if (!match) return fallback;
  const amount = Number(match[1]);
  return match[2] === 's' ? amount * 1000 : amount;
}

export interface FlowPulseOptions {
  /** How long the wires flow after mount; defaults to --motion-flow-load. */
  loadMs?: number;
  /** How long they flow after `value` changes; defaults to --motion-flow-pulse. */
  pulseMs?: number;
}

/**
 * True while the wires should flow: for a while after mount, then again for a
 * shorter while each time `value` changes (compared with Object.is).
 */
export function useFlowPulse(value: unknown, { loadMs, pulseMs }: FlowPulseOptions = {}): boolean {
  // Run 0 is the load run; each change of `value` starts the next one.
  const [seen, setSeen] = useState(value);
  const [run, setRun] = useState(0);
  const [stopped, setStopped] = useState(-1);
  if (!Object.is(seen, value)) {
    setSeen(value);
    setRun(run + 1);
  }

  useEffect(() => {
    const ms =
      run === 0
        ? (loadMs ?? motionMs('--motion-flow-load', FLOW_LOAD_MS))
        : (pulseMs ?? motionMs('--motion-flow-pulse', FLOW_PULSE_MS));
    const timer = setTimeout(() => setStopped(run), ms);
    return () => clearTimeout(timer);
    // The lengths apply to the next run; changing them alone starts none.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [run]);

  return stopped !== run;
}
