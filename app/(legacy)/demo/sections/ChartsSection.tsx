'use client';

import React, { useMemo } from 'react';
import dynamic from 'next/dynamic';
import { LineChart, MousePointer2, Spline } from 'lucide-react';
import { ChartFrame, ChartTooltipCard, KeyPointChart, KeyPointList, useChartTheme } from '@/components/ui/charts';
import { ownUnitTick } from '@/lib/chart-scale';
import { demoMedianPath } from '@/lib/demo/mockChartData';
import { COMPACT } from '@/lib/calculators/leverage/narrative';
import { formatCurrency } from '@/lib/format';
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

function band(low: number, high: number): string {
  return `${formatCurrency(low, COMPACT)} to ${formatCurrency(high, COMPACT)}`;
}

// Loaded the way the leverage comparison loads it (audit H1).
const DcaPathChart = dynamic(() => import('@/app/(legacy)/tools/leverage-comparison/components/DcaPathChart'), { ssr: false });

export function ChartsSection() {
  const points = useMemo(() => demoMedianPath(), []);
  const year10 = points[120];
  const theme = useChartTheme();

  return (
    <DemoSection
      title="Charts"
      intro="Recharts charts sit inside ChartFrame; the flow pages draw plain SVG with KeyPointChart. Both take their colors from useChartTheme, so they follow light and dark mode."
    >
      <DemoBlock title="ChartFrame" icon={LineChart}>
        <DemoEntry
          name="ChartFrame with a production chart"
          description={<>The leverage comparison&apos;s <Code>DcaPathChart</Code> on fixture data (lib/demo/mockChartData.ts). The frame reserves a fixed height (<Code>compact</Code>: h-72, h-96 from md), mounts the chart near the viewport with <Code>deferUntilVisible</Code>, and puts the caption below as the figure&apos;s name. Series spread <Code>CHART_SERIES_DEFAULTS</Code> (no animation).</>}
        >
          <ChartFrame
            deferUntilVisible
            modeNote="Follows the site-wide dollar toggle"
            caption="Balances in today's dollars or future dollars, per the site-wide toggle. Lines are the median balance; shaded bands span the 10th to 90th percentile. Fixture data: $500 a month for 20 years."
          >
            <DcaPathChart points={points} leverageRatio={2} />
          </ChartFrame>
        </DemoEntry>
      </DemoBlock>

      <DemoBlock title="KeyPointChart" icon={Spline}>
        <DemoEntry
          name="KeyPointChart and KeyPointList"
          description={<>The flow pages&apos; plain-SVG chart (no Recharts): one line through <Code>points</Code>, or several through <Code>series</Code> (<Code>main</Code>, <Code>muted</Code>, <Code>dashed</Code>), numbered yellow tags at the key points that step aside when they would cover another tag, a dot or a line, and fewer ticks under 400px. <Code>KeyPointList</Code> names the tags under it. Fixture data.</>}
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

      <DemoBlock title="ChartTooltipCard" icon={MousePointer2}>
        <DemoEntry name="ChartTooltipCard" description="The hover card every chart's Tooltip content renders: a title, then rows with a series color or a muted line.">
          <ChartTooltipCard
            className="max-w-xs"
            title="Year 10"
            rows={[
              { label: 'Index fund median', value: formatCurrency(year10.indexDca), color: theme.primary },
              { label: '10th to 90th', value: band(year10.indexDcaP10, year10.indexDcaP90), muted: true },
              { label: '2x fund median', value: formatCurrency(year10.leveragedDca), color: theme.warning },
              { label: '10th to 90th', value: band(year10.leveragedDcaP10, year10.leveragedDcaP90), muted: true },
            ]}
          />
        </DemoEntry>
      </DemoBlock>
    </DemoSection>
  );
}

export default ChartsSection;
