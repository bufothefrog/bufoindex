/**
 * The shared plain-SVG chart (components/ui/charts/KeyPointChart): one line
 * or several in their styles, ticks by width, and numbered tags that never
 * cover each other, another key point's dot or a line, even when two end
 * values are close.
 */

import React from 'react';
import { render as rtlRender, screen } from '@testing-library/react';
import { ThemeProvider } from '@/contexts/ThemeContext';
import { afterEach, beforeAll, afterAll, describe, expect, it, vi } from 'vitest';
import { KeyPointChart, type ChartMarker, type ChartSeries } from '@/components/ui/charts';
import { ownUnitTick } from '@/lib/chart-scale';
import { ResizeObserverStub } from '@/test/utils/resizeObserver';

beforeAll(() => {
  vi.stubGlobal('ResizeObserver', ResizeObserverStub);
});

afterAll(() => {
  vi.unstubAllGlobals();
});

const render = (ui: React.ReactElement) => rtlRender(ui, { wrapper: ThemeProvider });

let widthSpy: ReturnType<typeof vi.spyOn> | null = null;

afterEach(() => {
  widthSpy?.mockRestore();
  widthSpy = null;
});

function atWidth(width: number) {
  widthSpy = vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(width);
}

const YEARS = Array.from({ length: 41 }, (_, x) => x);
const line = (id: string, end: number, style: ChartSeries['style']): ChartSeries => ({
  id,
  style,
  points: YEARS.map((x) => ({ x, y: 25_000 + ((end - 25_000) * x) / 40 })),
});

function series(a: number, b: number, c: number): ChartSeries[] {
  return [line('bad', c, 'dashed'), line('index', b, 'muted'), line('fund', a, 'main')];
}

const markers = (a: number, b: number, c: number): ChartMarker[] => [
  { n: 1, x: 40, y: a },
  { n: 2, x: 40, y: b },
  { n: 3, x: 40, y: c },
];

interface Rect {
  left: number;
  right: number;
  top: number;
  bottom: number;
}

const num = (el: Element, name: string) => Number(el.getAttribute(name));

function tagRects(container: HTMLElement): Rect[] {
  return Array.from(container.querySelectorAll('[data-marker] rect')).map((r) => ({
    left: num(r, 'x'),
    right: num(r, 'x') + num(r, 'width'),
    top: num(r, 'y'),
    bottom: num(r, 'y') + num(r, 'height'),
  }));
}

function dotRects(container: HTMLElement): Rect[] {
  return Array.from(container.querySelectorAll('[data-marker] circle')).map((c) => ({
    left: num(c, 'cx') - 5,
    right: num(c, 'cx') + 5,
    top: num(c, 'cy') - 5,
    bottom: num(c, 'cy') + 5,
  }));
}

const overlap = (a: Rect, b: Rect) => a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;

function render3(a: number, b: number, c: number) {
  return render(
    <KeyPointChart
      series={series(a, b, c)}
      markers={markers(a, b, c)}
      yTick={ownUnitTick}
      xTick={(x) => (x === 0 ? 'now' : `${x} yr`)}
      yTickCount={5}
      label="Balance by year"
    />
  );
}

describe('KeyPointChart', () => {
  it('draws each series in its style, the main line last, with year ticks and own-unit money ticks', () => {
    const { container } = render3(922_371, 776_692, 162_750);
    expect(screen.getByRole('img', { name: 'Balance by year' })).toBeInTheDocument();
    const lines = Array.from(container.querySelectorAll('polyline'));
    expect(lines.map((l) => [l.getAttribute('data-series'), l.getAttribute('stroke-width'), l.getAttribute('stroke-dasharray')])).toEqual([
      ['bad', '1.5', '5 4'],
      ['index', '2.5', null],
      ['fund', '3', null],
    ]);
    const ticks = Array.from(container.querySelectorAll('text')).map((t) => t.textContent);
    expect(ticks).toEqual(expect.arrayContaining(['0', '250K', '500K', '750K', '1M', 'now', '10 yr', '20 yr', '30 yr', '40 yr']));
  });

  it('puts the drawing example tags 1 and 3 above their dots and 2 below, covering nothing', () => {
    const { container } = render3(922_371, 776_692, 162_750);
    const tags = tagRects(container);
    const dots = dotRects(container);
    const dotY = dots.map((d) => (d.top + d.bottom) / 2);
    expect(tags[0].bottom).toBeLessThan(dotY[0]);
    expect(tags[1].top).toBeGreaterThan(dotY[1]);
    expect(tags[2].bottom).toBeLessThan(dotY[2]);
    for (const [i, tag] of tags.entries()) {
      tags.forEach((other, j) => j !== i && expect(overlap(tag, other)).toBe(false));
      dots.forEach((dot) => expect(overlap(tag, dot)).toBe(false));
    }
  });

  it('keeps tags apart when the end values nearly meet, on a phone too', () => {
    for (const width of [680, 330]) {
      atWidth(width);
      const { container, unmount } = render3(300_000, 299_000, 296_000);
      const tags = tagRects(container);
      for (const [i, tag] of tags.entries()) {
        tags.forEach((other, j) => j !== i && expect(overlap(tag, other)).toBe(false));
        expect(tag.top).toBeGreaterThanOrEqual(0);
        expect(tag.right).toBeLessThanOrEqual(width);
      }
      unmount();
    }
  });

  it('shows fewer x ticks on a phone', () => {
    atWidth(330);
    const { container } = render3(922_371, 776_692, 162_750);
    const ticks = Array.from(container.querySelectorAll('text')).map((t) => t.textContent);
    expect(ticks).toEqual(expect.arrayContaining(['now', '20 yr', '40 yr']));
    expect(ticks).not.toContain('10 yr');
    expect(container.querySelector('svg')).toHaveAttribute('width', '330');
  });

  it('still draws one line from points alone', () => {
    const { container } = render(
      <KeyPointChart points={[{ x: 30, y: 0 }, { x: 90, y: 100 }]} markers={[{ n: 1, x: 90, y: 100 }]} yTick={String} label="One line" />
    );
    expect(container.querySelectorAll('polyline')).toHaveLength(1);
    expect(container.querySelector('polyline')).toHaveAttribute('stroke-width', '3');
  });

  it("takes the highlight of the calculator scope it sits in, and the root's outside one", () => {
    const root = document.documentElement;
    root.style.setProperty('--highlight', '50.1 100% 68%');
    try {
      const chart = (
        <KeyPointChart points={[{ x: 0, y: 0 }, { x: 10, y: 100 }]} markers={[{ n: 1, x: 10, y: 100 }]} yTick={String} label="Scoped" />
      );
      const scoped = render(<div style={{ '--highlight': '15.9 100% 77.1%' } as React.CSSProperties}>{chart}</div>);
      expect(scoped.container.querySelector('[data-marker] circle')).toHaveAttribute('fill', 'hsl(15.9 100% 77.1%)');
      expect(scoped.container.querySelector('[data-marker] rect')).toHaveAttribute('fill', 'hsl(15.9 100% 77.1%)');
      scoped.unmount();
      const plain = render(chart);
      expect(plain.container.querySelector('[data-marker] circle')).toHaveAttribute('fill', 'hsl(50.1 100% 68%)');
    } finally {
      root.style.removeProperty('--highlight');
    }
  });
});
