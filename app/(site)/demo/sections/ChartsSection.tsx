'use client';

import React from 'react';
import { KeyPointChart, KeyPointList } from '@/components/ui/charts';
import { ownUnitTick } from '@/lib/chart-scale';
import { Code, DemoBlock, DemoEntry, DemoSection } from './DemoBlock';

/** Fixture lines for the key-point chart: three made-up balances over ten years. */
const YEARS = Array.from({ length: 11 }, (_, year) => year);
const KEY_SERIES = [
  { id: 'low', style: 'dashed' as const, points: YEARS.map((x) => ({ x, y: 10_000 + 4_000 * x })) },
  { id: 'index', style: 'muted' as const, points: YEARS.map((x) => ({ x, y: 10_000 * 1.12 ** x })) },
  { id: 'fund', style: 'main' as const, points: YEARS.map((x) => ({ x, y: 10_000 * 1.14 ** x })) },
];
const KEY_ITEMS = [
  { n: 1, label: 'fund, $37,072' },
  { n: 2, label: 'index, $31,058' },
  { n: 3, label: 'low, $50,000' },
];

export function ChartsSection() {
  return (
    <DemoSection
      title="Charts"
      intro="The flow pages draw plain SVG with KeyPointChart; it takes its colors from useChartTheme, so it follows light and dark mode."
    >
      <DemoBlock title="KeyPointChart">
        <DemoEntry
          name="KeyPointChart and KeyPointList"
          description={<>The flow pages&apos; plain-SVG chart: one line through <Code>points</Code>, or several through <Code>series</Code> (<Code>main</Code>, <Code>muted</Code>, <Code>dashed</Code>), numbered yellow tags at the key points that step aside when they would cover another tag, a dot or a line, and fewer ticks under 400px. <Code>KeyPointList</Code> names the tags under it. The first time it scrolls into view its lines draw and the tags appear in number order; later data changes redraw nothing. Fixture data.</>}
        >
          <KeyPointChart
            series={KEY_SERIES}
            markers={[
              { n: 1, x: 10, y: 10_000 * 1.14 ** 10 },
              { n: 2, x: 10, y: 10_000 * 1.12 ** 10 },
              { n: 3, x: 10, y: 50_000 },
            ]}
            yTick={ownUnitTick}
            xTick={(x) => (x === 0 ? 'now' : `${x} yr`)}
            yTickCount={5}
            label="Three fixture balances over ten years: fund $37,072, index $31,058, low $50,000"
          />
          <KeyPointList items={KEY_ITEMS} />
        </DemoEntry>
      </DemoBlock>
    </DemoSection>
  );
}

export default ChartsSection;
