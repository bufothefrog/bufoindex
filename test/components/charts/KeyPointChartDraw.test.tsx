/**
 * KeyPointChart's first sight: hidden until it scrolls into view, then the
 * solid lines draw (a dashed one fades), the key points appear in number
 * order, and after that the chart rests; a data change redraws nothing.
 * Without motion it is drawn from the start.
 */

import React from 'react';
import { act, render as rtlRender } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ThemeProvider } from '@/contexts/ThemeContext';
import { KeyPointChart, type ChartSeries } from '@/components/ui/charts';
import { ownUnitTick } from '@/lib/chart-scale';
import { ResizeObserverStub } from '@/test/utils/resizeObserver';

let seen: ((entries: Array<{ isIntersecting: boolean }>) => void) | null = null;
class IntersectionObserverStub {
  constructor(callback: (entries: Array<{ isIntersecting: boolean }>) => void) {
    seen = callback;
  }
  observe() {}
  disconnect() {}
}

function stubMotion(allowed: boolean) {
  vi.spyOn(window, 'matchMedia').mockImplementation(
    (query: string) =>
      ({
        matches: allowed && query.includes('no-preference'),
        media: query,
        addEventListener: () => {},
        removeEventListener: () => {},
      }) as unknown as MediaQueryList
  );
}

beforeEach(() => {
  vi.useFakeTimers();
  vi.stubGlobal('ResizeObserver', ResizeObserverStub);
  vi.stubGlobal('IntersectionObserver', IntersectionObserverStub);
  vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(680);
  seen = null;
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

const SERIES = (end: number): ChartSeries[] => [
  { id: 'bad', style: 'dashed', points: [{ x: 0, y: 0 }, { x: 10, y: end / 2 }] },
  { id: 'fund', style: 'main', points: [{ x: 0, y: 0 }, { x: 10, y: end }] },
];

function Chart({ end }: { end: number }) {
  return (
    <KeyPointChart
      series={SERIES(end)}
      markers={[
        { n: 2, x: 10, y: end / 2 },
        { n: 1, x: 10, y: end },
      ]}
      yTick={ownUnitTick}
      label="chart"
    />
  );
}

const render = (ui: React.ReactElement) => rtlRender(ui, { wrapper: ThemeProvider });

describe('KeyPointChart draw-in', () => {
  it('waits hidden, draws when seen, shows the key points in number order, then rests for good', () => {
    stubMotion(true);
    const { container, rerender } = render(<Chart end={100} />);
    const fund = () => container.querySelector('[data-series="fund"]');
    const bad = () => container.querySelector('[data-series="bad"]');
    const point = (n: number) => container.querySelector(`[data-marker="${n}"]`);
    expect(fund()).toHaveAttribute('pathLength', '1');
    expect(fund()).toHaveClass('chart-draw-wait-line');
    expect(bad()).toHaveClass('chart-draw-wait');
    expect(point(1)).toHaveClass('chart-draw-wait');

    act(() => seen?.([{ isIntersecting: true }]));
    expect(fund()).toHaveClass('chart-draw-line');
    expect(bad()).toHaveClass('chart-draw-fade');
    expect(point(1)).toHaveClass('chart-draw-point');
    expect((point(1) as HTMLElement).style.getPropertyValue('--key-point-order')).toBe('0');
    expect((point(2) as HTMLElement).style.getPropertyValue('--key-point-order')).toBe('1');

    act(() => vi.advanceTimersByTime(1000));
    expect(fund()).not.toHaveAttribute('pathLength');
    expect(fund()).not.toHaveAttribute('class');
    expect(point(1)).not.toHaveAttribute('class');

    rerender(<Chart end={200} />);
    expect(fund()).not.toHaveAttribute('class');
    expect(point(2)).not.toHaveAttribute('class');
  });

  it('is drawn from the start under reduced motion', () => {
    stubMotion(false);
    const { container } = render(<Chart end={100} />);
    expect(container.querySelector('[data-series="fund"]')).not.toHaveAttribute('pathLength');
    expect(container.querySelector('[data-marker="1"]')).not.toHaveAttribute('class');
    expect(seen).toBeNull();
  });
});
