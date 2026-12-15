/**
 * useFlowPulse: the wires flow for the load run after mount, again for the
 * pulse run after each change of the watched value, and stop on their own.
 */

import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { FLOW_LOAD_MS, FLOW_PULSE_MS, motionMs, useFlowPulse } from '@/components/flow/useFlowPulse';

const LENGTHS = { loadMs: 4000, pulseMs: 2000 };

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  vi.useRealTimers();
  document.documentElement.style.removeProperty('--motion-flow-load');
});

function setup(initial: unknown) {
  return renderHook(({ value }) => useFlowPulse(value, LENGTHS), { initialProps: { value: initial } });
}

describe('useFlowPulse', () => {
  it('flows for the load run after mount, then rests', () => {
    const { result } = setup('a');
    expect(result.current).toBe(true);
    act(() => vi.advanceTimersByTime(3999));
    expect(result.current).toBe(true);
    act(() => vi.advanceTimersByTime(1));
    expect(result.current).toBe(false);
    act(() => vi.advanceTimersByTime(60_000));
    expect(result.current).toBe(false);
  });

  it('does nothing beyond the load run while the value stays the same', () => {
    const { result, rerender } = setup('a');
    act(() => vi.advanceTimersByTime(4000));
    rerender({ value: 'a' });
    expect(result.current).toBe(false);
  });

  it('flows again for the pulse run when the value changes', () => {
    const { result, rerender } = setup('a');
    act(() => vi.advanceTimersByTime(4000));
    rerender({ value: 'b' });
    expect(result.current).toBe(true);
    act(() => vi.advanceTimersByTime(1999));
    expect(result.current).toBe(true);
    act(() => vi.advanceTimersByTime(1));
    expect(result.current).toBe(false);
  });

  it('restarts the pulse run on a second change', () => {
    const { result, rerender } = setup('a');
    act(() => vi.advanceTimersByTime(4000));
    rerender({ value: 'b' });
    act(() => vi.advanceTimersByTime(1500));
    rerender({ value: 'c' });
    act(() => vi.advanceTimersByTime(1500));
    expect(result.current).toBe(true);
    act(() => vi.advanceTimersByTime(500));
    expect(result.current).toBe(false);
  });

  it('a change during the load run ends a pulse run after the change', () => {
    const { result, rerender } = setup('a');
    act(() => vi.advanceTimersByTime(1000));
    rerender({ value: 'b' });
    act(() => vi.advanceTimersByTime(1999));
    expect(result.current).toBe(true);
    act(() => vi.advanceTimersByTime(1));
    expect(result.current).toBe(false);
  });

  it('clears its timer on unmount', () => {
    const { unmount } = setup('a');
    expect(vi.getTimerCount()).toBe(1);
    unmount();
    expect(vi.getTimerCount()).toBe(0);
  });

  it('reads the run lengths from the stylesheet when none are given', () => {
    document.documentElement.style.setProperty('--motion-flow-load', '1.5s');
    const { result } = renderHook(() => useFlowPulse('a'));
    act(() => vi.advanceTimersByTime(1499));
    expect(result.current).toBe(true);
    act(() => vi.advanceTimersByTime(1));
    expect(result.current).toBe(false);
  });
});

describe('motionMs', () => {
  it('reads seconds and milliseconds, and falls back on anything else', () => {
    const root = document.documentElement.style;
    root.setProperty('--motion-flow-load', '4s');
    expect(motionMs('--motion-flow-load', 1)).toBe(4000);
    root.setProperty('--motion-flow-load', '250ms');
    expect(motionMs('--motion-flow-load', 1)).toBe(250);
    // A minified stylesheet writes 0.28s as .28s.
    root.setProperty('--motion-flow-load', '.28s');
    expect(motionMs('--motion-flow-load', 1)).toBe(280);
    root.setProperty('--motion-flow-load', 'soon');
    expect(motionMs('--motion-flow-load', 7)).toBe(7);
    expect(motionMs('--motion-unset', FLOW_PULSE_MS)).toBe(FLOW_PULSE_MS);
    expect(FLOW_LOAD_MS).toBe(4000);
  });
});
