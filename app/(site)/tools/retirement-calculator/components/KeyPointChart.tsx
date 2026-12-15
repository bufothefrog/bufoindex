'use client';

import React, { useLayoutEffect, useRef, useState } from 'react';
import { useChartTheme } from '@/components/ui/charts/useChartTheme';
import { rangeTicks, valueTicks } from '@/lib/chart-scale';

export interface ChartPoint {
  x: number;
  y: number;
}

export interface ChartMarker {
  /** The number on the yellow tag; the list under the chart names it. */
  n: number;
  /** null puts the tag at the right end of the level line. */
  x: number | null;
  y: number;
}

export interface KeyPointChartProps {
  points: readonly ChartPoint[];
  markers: readonly ChartMarker[];
  /** A dashed vertical line at this x (the retirement age). */
  verticalAt?: number | null;
  /** A dashed level line at this y (the current savings rate). */
  levelAt?: number | null;
  /** Writes a y tick ("1.2M", "20%"), given the axis's top tick for its unit. */
  yTick: (value: number, top: number) => string;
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

/**
 * A line in ink over hairline gridlines, plain SVG at the measured width so
 * the 11px mono ticks stay 11px; fewer ticks on a phone. Numbered yellow
 * tags mark the key points; a tag that would cover an earlier one goes under
 * its dot. Colors come from useChartTheme().
 */
export function KeyPointChart({ points, markers, verticalAt, levelAt, yTick, label }: KeyPointChartProps) {
  const theme = useChartTheme();
  const box = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState<number | null>(null);

  useLayoutEffect(() => {
    const node = box.current;
    if (!node) return;
    setWidth(node.clientWidth || DEFAULT_WIDTH);
    const observer = new ResizeObserver(() => setWidth(node.clientWidth || DEFAULT_WIDTH));
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  const W = width ?? DEFAULT_WIDTH;
  const wide = W > PHONE_BREAK;
  const H = wide ? 220 : 190;

  if (width === null || points.length === 0) {
    return <div ref={box} style={{ height: H }} className="mt-1 w-full" />;
  }

  const L = wide ? 44 : 34;
  const R = W - 26;
  const B = H - 30;
  const xMin = points[0].x;
  const xMax = points[points.length - 1].x;
  const yMax = Math.max(...points.map((p) => p.y), ...markers.map((m) => m.y), levelAt ?? 0);
  const yTicks = valueTicks(yMax, 4);
  const yTop = yTicks[yTicks.length - 1];
  const X = (x: number) => (xMax === xMin ? L : L + ((x - xMin) / (xMax - xMin)) * (R - L));
  const Y = (y: number) => B - (Math.max(0, y) / yTop) * (B - TOP);
  const text = { fontFamily: theme.fontMono, fontSize: 11 } as const;

  const placed: { x: number; top: number }[] = [];
  const tags = markers.map((m) => {
    const cx = m.x === null ? R - TAG_W / 2 : X(m.x);
    const cy = Y(m.y);
    let dy = TAG_ABOVE;
    const clash = (d: number) => placed.some((p) => Math.abs(p.x - cx) < TAG_W + 6 && Math.abs(p.top - (cy + d - 11)) < TAG_H + 2);
    if (clash(dy) && cy + TAG_BELOW + 4 <= H) dy = TAG_BELOW;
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
            {x}
          </text>
        ))}
        {verticalAt !== undefined && verticalAt !== null && (
          <line x1={X(verticalAt)} y1={TOP} x2={X(verticalAt)} y2={B} stroke={theme.ink} strokeWidth={1.5} strokeDasharray="4 4" />
        )}
        {levelAt !== undefined && levelAt !== null && (
          <line x1={L} y1={Y(levelAt)} x2={R} y2={Y(levelAt)} stroke={theme.ink} strokeWidth={1.5} strokeDasharray="4 4" />
        )}
        <polyline
          fill="none"
          stroke={theme.ink}
          strokeWidth={3}
          strokeLinejoin="round"
          points={points.map((p) => `${X(p.x)},${Y(p.y)}`).join(' ')}
        />
        {tags.map((t) => (
          <g key={t.n}>
            {t.x !== null && <circle cx={t.cx} cy={t.cy} r={5} fill={theme.highlight} stroke={theme.ink} strokeWidth={2} />}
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
