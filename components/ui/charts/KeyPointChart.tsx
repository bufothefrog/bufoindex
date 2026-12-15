'use client';

import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { prefersMotion } from '@/components/flow/motion';
import { motionMs } from '@/components/flow/useFlowPulse';
import { useChartTheme } from '@/components/ui/charts/useChartTheme';
import { rangeTicks, valueTicks } from '@/lib/chart-scale';

export interface ChartPoint {
  x: number;
  y: number;
}

/** main: a thick ink line; muted: a thinner grey one; dashed: a thin dashed ink one. */
export type ChartSeriesStyle = 'main' | 'muted' | 'dashed';

export interface ChartSeries {
  id: string;
  points: readonly ChartPoint[];
  /** main by default. */
  style?: ChartSeriesStyle;
}

export interface ChartMarker {
  /** The number on the highlight tag; the list under the chart names it. */
  n: number;
  /** null puts the tag at the right end of the level line. */
  x: number | null;
  y: number;
}

export interface KeyPointChartProps {
  /** One line, drawn as main; leave out when giving series. */
  points?: readonly ChartPoint[];
  /** Several lines, drawn in order (the last on top); all share the axes. */
  series?: readonly ChartSeries[];
  markers: readonly ChartMarker[];
  /** A dashed vertical line at this x (the retirement age). */
  verticalAt?: number | null;
  /** A dashed level line at this y (the current savings rate). */
  levelAt?: number | null;
  /** Writes a y tick ("1.2M", "20%"), given the axis's top tick for its unit. */
  yTick: (value: number, top: number) => string;
  /** Writes an x tick ("now", "10 yr"); the number by default. */
  xTick?: (value: number) => string;
  /** About how many y ticks, 0 included (default 4). */
  yTickCount?: number;
  /** The chart's accessible name, stating its key figures. */
  label: string;
}

/** Width used before the first measure (and where nothing can be measured). */
const DEFAULT_WIDTH = 680;
const PHONE_BREAK = 400;
const TOP = 25;
const TAG_W = 18;
const TAG_H = 15;
const TAG_ABOVE = -12;
const TAG_BELOW = 26;
/** How far a stacked tag moves past the first one, when the spots above and below are taken. */
const TAG_STEP = TAG_H + 2;
const DOT_R = 5;

/** The draw-in's timings when the stylesheet cannot be read. */
const DRAW_MS = 400;
const POINT_STAGGER_MS = 90;
const POINT_MS = 180;

/**
 * The first sight of a chart: waiting (lines and key points hidden until it
 * scrolls into view), drawing, then done for good, so later data changes
 * redraw nothing. Without motion, or without IntersectionObserver, it starts done.
 */
type DrawState = 'waiting' | 'drawing' | 'done';

function initialDraw(): DrawState {
  return prefersMotion() && typeof IntersectionObserver !== 'undefined' ? 'waiting' : 'done';
}

const STROKES: Record<ChartSeriesStyle, { width: number; dash?: string }> = {
  main: { width: 3 },
  muted: { width: 2.5 },
  dashed: { width: 1.5, dash: '5 4' },
};

interface Box {
  left: number;
  right: number;
  top: number;
  bottom: number;
}

const overlaps = (a: Box, b: Box) => a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;

/** True when the segment from (x1, y1) to (x2, y2) passes through the box. */
function segmentHits(box: Box, x1: number, y1: number, x2: number, y2: number): boolean {
  if (Math.max(x1, x2) < box.left || Math.min(x1, x2) > box.right) return false;
  const steps = Math.max(1, Math.ceil(Math.hypot(x2 - x1, y2 - y1) / 2));
  for (let i = 0; i <= steps; i++) {
    const x = x1 + ((x2 - x1) * i) / steps;
    const y = y1 + ((y2 - y1) * i) / steps;
    if (x >= box.left && x <= box.right && y >= box.top && y <= box.bottom) return true;
  }
  return false;
}

/**
 * Lines in ink over hairline gridlines, plain SVG at the measured width so
 * the 11px mono ticks stay 11px; fewer ticks on a phone. Numbered highlight
 * tags mark the key points: each goes above its dot unless that covers an
 * earlier tag, another dot or a line, then below, then a step further out.
 * Colors come from useChartTheme(), read inside the chart, so the tags take
 * the page's highlight.
 */
export function KeyPointChart({
  points,
  series,
  markers,
  verticalAt,
  levelAt,
  yTick,
  xTick = String,
  yTickCount = 4,
  label,
}: KeyPointChartProps) {
  const box = useRef<HTMLDivElement>(null);
  const theme = useChartTheme(box);
  const [width, setWidth] = useState<number | null>(null);
  const [draw, setDraw] = useState<DrawState>(initialDraw);
  const measured = width !== null;

  useLayoutEffect(() => {
    const node = box.current;
    if (!node) return;
    setWidth(node.clientWidth || DEFAULT_WIDTH);
    const observer = new ResizeObserver(() => setWidth(node.clientWidth || DEFAULT_WIDTH));
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const node = box.current;
    if (draw !== 'waiting' || !measured || !node) return;
    const observer = new IntersectionObserver((entries) => {
      if (entries.some((entry) => entry.isIntersecting)) {
        setDraw('drawing');
        observer.disconnect();
      }
    });
    observer.observe(node);
    return () => observer.disconnect();
  }, [draw, measured]);

  const markerCount = markers.length;
  useEffect(() => {
    if (draw !== 'drawing') return;
    const total =
      motionMs('--motion-chart-draw', DRAW_MS) +
      Math.max(0, markerCount - 1) * motionMs('--motion-key-point-stagger', POINT_STAGGER_MS) +
      motionMs('--motion-key-point', POINT_MS);
    const timer = setTimeout(() => setDraw('done'), total + 50);
    return () => clearTimeout(timer);
    // The length is set when the drawing starts.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [draw]);

  const lines: readonly ChartSeries[] = series ?? (points ? [{ id: 'line', points, style: 'main' }] : []);
  const all = lines.flatMap((line) => line.points);

  const W = width ?? DEFAULT_WIDTH;
  const wide = W > PHONE_BREAK;
  const H = wide ? 220 : 190;

  if (width === null || all.length === 0) {
    return <div ref={box} style={{ height: H }} className="mt-1 w-full" />;
  }

  const L = wide ? 44 : 34;
  const R = W - 26;
  const B = H - 30;
  const xMin = Math.min(...all.map((p) => p.x));
  const xMax = Math.max(...all.map((p) => p.x));
  const yMax = Math.max(...all.map((p) => p.y), ...markers.map((m) => m.y), levelAt ?? 0);
  const yTicks = valueTicks(yMax, yTickCount);
  const yTop = yTicks[yTicks.length - 1];
  const X = (x: number) => (xMax === xMin ? L : L + ((x - xMin) / (xMax - xMin)) * (R - L));
  const Y = (y: number) => B - (Math.max(0, y) / yTop) * (B - TOP);
  const text = { fontFamily: theme.fontMono, fontSize: 11 } as const;

  const drawn = lines.map((line) => line.points.map((p) => [X(p.x), Y(p.y)] as const));
  // Key points appear in number order, whatever order they come in.
  const order = new Map([...markers].sort((a, b) => a.n - b.n).map((m, i) => [m.n, i]));
  const lineDraw = (dashed: boolean): React.SVGProps<SVGPolylineElement> => {
    if (draw === 'done') return {};
    if (dashed) return { className: draw === 'waiting' ? 'chart-draw-wait' : 'chart-draw-fade' };
    return { pathLength: 1, className: draw === 'waiting' ? 'chart-draw-wait-line' : 'chart-draw-line' };
  };
  const pointDraw = (n: number): React.SVGProps<SVGGElement> => {
    if (draw === 'done') return {};
    if (draw === 'waiting') return { className: 'chart-draw-wait' };
    return { className: 'chart-draw-point', style: { '--key-point-order': order.get(n) ?? 0 } as React.CSSProperties };
  };
  const dots: Box[] = markers
    .filter((m) => m.x !== null)
    .map((m) => {
      const cx = X(m.x as number);
      const cy = Y(m.y);
      return { left: cx - DOT_R - 1, right: cx + DOT_R + 1, top: cy - DOT_R - 1, bottom: cy + DOT_R + 1 };
    });
  const placed: { x: number; top: number }[] = [];
  const offsets = [TAG_ABOVE, TAG_BELOW, TAG_ABOVE - TAG_STEP, TAG_BELOW + TAG_STEP, TAG_ABOVE - 2 * TAG_STEP, TAG_BELOW + 2 * TAG_STEP];
  const tags = markers.map((m) => {
    const cx = m.x === null ? R - TAG_W / 2 : X(m.x);
    const cy = Y(m.y);
    const conflicts = (d: number): number => {
      const top = cy + d - 11;
      const tag: Box = { left: cx - TAG_W / 2, right: cx + TAG_W / 2, top, bottom: top + TAG_H };
      if (top < 0 || tag.bottom + 4 > H) return Infinity;
      let count = placed.filter((p) => Math.abs(p.x - cx) < TAG_W + 6 && Math.abs(p.top - top) < TAG_H + 2).length;
      count += dots.filter((dot) => overlaps(dot, tag)).length;
      for (const line of drawn) {
        for (let i = 1; i < line.length; i++) {
          if (segmentHits(tag, line[i - 1][0], line[i - 1][1], line[i][0], line[i][1])) {
            count += 1;
            break;
          }
        }
      }
      return count;
    };
    let dy = TAG_ABOVE;
    let best = Infinity;
    for (const d of offsets) {
      const c = conflicts(d);
      if (c < best) {
        best = c;
        dy = d;
      }
      if (c === 0) break;
    }
    placed.push({ x: cx, top: cy + dy - 11 });
    return { ...m, cx, cy, dy };
  });

  return (
    <div ref={box} className="mt-1 w-full">
      <svg role="img" aria-label={label} width={W} height={H} viewBox={`0 0 ${W} ${H}`} className="block">
        {yTicks.map((v) => (
          <g key={`y${v}`}>
            <line x1={L} y1={Y(v)} x2={R} y2={Y(v)} stroke={theme.grid} />
            <text x={L - 6} y={Y(v) + 4} textAnchor="end" fill={theme.muted} style={text}>
              {yTick(v, yTop)}
            </text>
          </g>
        ))}
        <line x1={L} y1={B} x2={R} y2={B} stroke={theme.ink} strokeWidth={2} />
        {rangeTicks(xMin, xMax, wide ? 7 : 4).map((x) => (
          <text key={`x${x}`} x={X(x)} y={B + 18} textAnchor="middle" fill={theme.muted} style={text}>
            {xTick(x)}
          </text>
        ))}
        {verticalAt !== undefined && verticalAt !== null && (
          <line x1={X(verticalAt)} y1={TOP} x2={X(verticalAt)} y2={B} stroke={theme.ink} strokeWidth={1.5} strokeDasharray="4 4" />
        )}
        {levelAt !== undefined && levelAt !== null && (
          <line x1={L} y1={Y(levelAt)} x2={R} y2={Y(levelAt)} stroke={theme.ink} strokeWidth={1.5} strokeDasharray="4 4" />
        )}
        {lines.map((line, i) => {
          const stroke = STROKES[line.style ?? 'main'];
          return (
            <polyline
              key={line.id}
              data-series={line.id}
              {...lineDraw(stroke.dash !== undefined)}
              fill="none"
              stroke={line.style === 'muted' ? theme.muted : theme.ink}
              strokeWidth={stroke.width}
              strokeDasharray={stroke.dash}
              strokeLinejoin="round"
              points={drawn[i].map(([x, y]) => `${x},${y}`).join(' ')}
            />
          );
        })}
        {tags.map((t) => (
          <g key={t.n} data-marker={t.n} {...pointDraw(t.n)}>
            {t.x !== null && <circle cx={t.cx} cy={t.cy} r={DOT_R} fill={theme.highlight} stroke={theme.ink} strokeWidth={2} />}
            <rect
              x={t.cx - TAG_W / 2}
              y={t.cy + t.dy - 11}
              width={TAG_W}
              height={TAG_H}
              rx={3}
              fill={theme.highlight}
              stroke={theme.ink}
              strokeWidth={1.5}
            />
            <text x={t.cx} y={t.cy + t.dy} textAnchor="middle" fill={theme.highlightText} style={{ ...text, fontWeight: 600 }}>
              {t.n}
            </text>
          </g>
        ))}
      </svg>
    </div>
  );
}

export interface KeyPointListProps {
  items: readonly { n: number; label: string }[];
}

/** The key points under a chart, each after its numbered yellow tag, in mono. */
export function KeyPointList({ items }: KeyPointListProps) {
  return (
    <ol className="m-0 flex list-none flex-wrap gap-x-3.5 gap-y-1.5 p-0 pt-2 font-mono text-math leading-normal">
      {items.map((item) => (
        <li key={item.n} className="flex min-w-0 items-baseline">
          <span className="mr-1.5 inline-block min-w-[22px] flex-none rounded-sm border-[1.5px] border-ink bg-highlight px-1 text-center font-semibold text-highlight-foreground">
            {item.n}
          </span>
          <span className="min-w-0 break-words">{item.label}</span>
        </li>
      ))}
    </ol>
  );
}

export default KeyPointChart;
