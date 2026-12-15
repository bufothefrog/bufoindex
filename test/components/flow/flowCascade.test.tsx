/**
 * The wires after an edit: the wires below the edited step flow one after
 * another for the same whole number of cycles, within the pulse; the wires
 * above stay still; with no edited step every wire flows as before.
 */

import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { cascadeRuns, Flow, FlowStep, FlowWire, itemOf, type FlowItemKind } from '@/components/flow';

const T = { staggerMs: 150, cycleMs: 1000, pulseMs: 2000 };
const ITEMS = ['step', 'wire', 'step', 'wire', 'step', 'wire', 'step'] as const;

describe('cascadeRuns', () => {
  it('flows every wire for as long as the Flow does when no step is known', () => {
    expect(cascadeRuns(ITEMS, null, T)).toEqual([
      { delayMs: 0, runs: null },
      { delayMs: 0, runs: null },
      { delayMs: 0, runs: null },
    ]);
  });

  it('stills the wires above the edited step and staggers the ones below', () => {
    expect(cascadeRuns(ITEMS, 2, T)).toEqual([
      { delayMs: 0, runs: 0 },
      { delayMs: 0, runs: 1 },
      { delayMs: 150, runs: 1 },
    ]);
  });

  it('gives a lone wire below the whole pulse', () => {
    expect(cascadeRuns(ITEMS, 4, T)).toEqual([
      { delayMs: 0, runs: 0 },
      { delayMs: 0, runs: 0 },
      { delayMs: 0, runs: 2 },
    ]);
  });

  it('shrinks the stagger so the last wire still ends within the pulse', () => {
    const many = Array.from({ length: 31 }, (_, i): FlowItemKind => (i % 2 === 0 ? 'step' : 'wire'));
    const runs = cascadeRuns(many, 0, T);
    const last = runs[runs.length - 1];
    expect(last.delayMs + (last.runs ?? 0) * T.cycleMs).toBeLessThanOrEqual(T.pulseMs);
    expect(runs.every((run) => run.runs === 1)).toBe(true);
  });

  it('treats an index outside the list as no step', () => {
    expect(cascadeRuns(ITEMS, -1, T)[0].runs).toBeNull();
  });
});

function Steps({ pulse }: { pulse: number }) {
  return (
    <Flow aria-label="Steps" pulse={pulse}>
      <FlowStep number={1} title="One">
        <input aria-label="first" />
      </FlowStep>
      <FlowWire />
      <FlowStep number={2} title="Two">
        <input aria-label="second" />
      </FlowStep>
      <FlowWire />
      <FlowStep number={3} title="Three" />
      <FlowWire />
      <FlowStep number={4} title="Four" />
    </Flow>
  );
}

const wires = (container: HTMLElement) => Array.from(container.querySelectorAll<HTMLElement>('[data-wire]'));
const run = (wire: HTMLElement) => [wire.style.getPropertyValue('--wire-delay'), wire.style.getPropertyValue('--wire-runs')];

describe('Flow', () => {
  it('finds the step an element sits in', () => {
    render(<Steps pulse={0} />);
    const list = screen.getByRole('list', { name: 'Steps' });
    expect(itemOf(list, screen.getByLabelText('second'))).toBe(screen.getByRole('listitem', { name: 'Two' }));
    expect(itemOf(list, document.body)).toBeNull();
  });

  it('pulses from the step just edited down, then from every wire when no step was edited', () => {
    const { container, rerender } = render(<Steps pulse={0} />);
    fireEvent.change(screen.getByLabelText('second'), { target: { value: '5' } });
    rerender(<Steps pulse={1} />);
    const [above, next, last] = wires(container);
    expect(run(above)).toEqual(['0ms', '0']);
    expect(run(next)).toEqual(['0ms', '1']);
    expect(run(last)).toEqual(['150ms', '1']);
    rerender(<Steps pulse={2} />);
    expect(wires(container).map(run)).toEqual([
      ['', ''],
      ['', ''],
      ['', ''],
    ]);
  });

  it('does not take opening a panel for an edit', () => {
    const { container, rerender } = render(
      <Flow pulse={0}>
        <FlowStep number={1} title="One">
          <button type="button" aria-expanded={false}>
            Open
          </button>
        </FlowStep>
        <FlowWire />
        <FlowStep number={2} title="Two" />
      </Flow>
    );
    fireEvent.click(screen.getByRole('button', { name: 'Open' }));
    rerender(
      <Flow pulse={1}>
        <FlowStep number={1} title="One">
          <button type="button" aria-expanded={false}>
            Open
          </button>
        </FlowStep>
        <FlowWire />
        <FlowStep number={2} title="Two" />
      </Flow>
    );
    expect(run(wires(container)[0])).toEqual(['', '']);
  });
});
