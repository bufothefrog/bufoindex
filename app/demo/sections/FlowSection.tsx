'use client';

import React, { useState } from 'react';
import { Cable, Calculator, Info, ListOrdered, Sliders, SquareCheck, Workflow } from 'lucide-react';
import {
  CheckIt,
  Flow,
  FlowStep,
  FlowWire,
  InfoPeek,
  MathPanel,
  ShowMathToggle,
  SliderRow,
  type CheckItItem,
  type MathLine,
} from '@/components/flow';
import { Code, DemoBlock, DemoEntry, DemoSection } from './DemoBlock';

const REPO = 'https://github.com/bufothefrog/bufoindex/blob/main';

/** Static figures copied from the approved rebalancer mockup; nothing here is computed. */
const SHORTFALL_MATH: readonly MathLine[] = [
  'shortfall = target % x $9,275 - held',
  { expression: 'US    60% x 9,275 = 5,565 - 7,500', result: '-1,935', tone: 'warning' },
  { expression: 'Intl  20% x 9,275 = 1,855 - 1,275', result: '580' },
  { expression: 'Bonds 20% x 9,275 = 1,855 -     0', result: '1,855' },
];

const BUY_MATH: readonly MathLine[] = [
  'shares = floor(min(cash, shortfall) / price), classes in order',
  { expression: 'Intl  floor(min(500, 580) / 85)', result: '5' },
  '      cost 425, cash 75',
  { expression: 'Bonds floor(min(75, 1,855) / 70)', result: '1' },
  '      cost 70, cash 5',
];

const AFTER_MATH: readonly MathLine[] = [
  'share = value after / $9,270 invested',
  { expression: 'US    7,500 / 9,270', result: '80.9%' },
  { expression: 'Intl  1,700 / 9,270', result: '18.3%' },
  { expression: 'Bonds    70 / 9,270', result: '0.8%' },
];

const VXUS_PEEK: readonly MathLine[] = [
  'Intl short $580, cash $500',
  { expression: 'floor(min(500, 580) / 85)', result: '5' },
  { expression: '5 x $85', result: '$425' },
  'cash left $75',
];

const CHECK_IT: readonly CheckItItem[] = [
  { label: 'Rule', value: 'portfolioRebalancing.ts', href: `${REPO}/lib/calculations/portfolioRebalancing.ts` },
  { label: 'Tests', value: 'portfolioRebalancing.test.ts', href: `${REPO}/test/lib/calculations/portfolioRebalancing.test.ts` },
  { label: 'Prices', value: 'yours' },
  { label: 'Rounding', value: 'whole shares, down' },
  { label: 'Selling', value: 'off' },
];

/** A row of a step: a label and a mono figure. */
function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-baseline justify-between gap-3 border-t border-border py-2 text-row first:border-t-0">
      <span>{label}</span>
      <span className="text-right font-mono">{children}</span>
    </div>
  );
}

/** The small pill on a step header (Edit, Copy). */
function Pill({ children }: { children: React.ReactNode }) {
  return (
    <button
      type="button"
      className="rounded-full border border-current px-2.5 py-0.5 text-chip text-muted-foreground hover:text-foreground focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring"
    >
      {children}
    </button>
  );
}

export interface FlowSectionProps {
  /** Keeps control names and ids unique when the gallery renders twice (light and dark). */
  idPrefix: string;
}

function RebalancerExample({ idPrefix }: FlowSectionProps) {
  const [showMath, setShowMath] = useState(false);
  const [mix, setMix] = useState({ us: 60, intl: 20, bonds: 20 });
  const [deposit, setDeposit] = useState(500);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h3 className="text-title-sm font-bold tracking-tight sm:text-title">What should my $500 buy?</h3>
        <ShowMathToggle checked={showMath} onCheckedChange={setShowMath} />
      </div>
      <div className="flex flex-wrap items-start gap-8">
        <Flow aria-label="Rebalancing steps" className="min-w-0 flex-[999_1_30rem]">
          <FlowStep number={1} title="Target mix">
            <SliderRow name={`${idPrefix}-mix-us`} label="US stocks" value={mix.us} onChange={(us) => setMix({ ...mix, us })} min={0} max={100} suffix="%" />
            <SliderRow name={`${idPrefix}-mix-intl`} label="Intl stocks" value={mix.intl} onChange={(intl) => setMix({ ...mix, intl })} min={0} max={100} suffix="%" />
            <SliderRow name={`${idPrefix}-mix-bonds`} label="Bonds" value={mix.bonds} onChange={(bonds) => setMix({ ...mix, bonds })} min={0} max={100} suffix="%" />
          </FlowStep>
          <FlowWire />
          <FlowStep number={2} title="Holdings" right={<Pill>Edit</Pill>}>
            <Row label="VTI">20 x $375 = $7,500</Row>
            <Row label="VXUS">15 x $85 = $1,275</Row>
            <Row label="BND">0 x $70 = $0</Row>
          </FlowStep>
          <FlowWire label="$8,775" />
          <FlowStep number={3} title="New cash">
            <SliderRow name={`${idPrefix}-deposit`} label="Deposit" value={deposit} onChange={setDeposit} min={0} max={2000} step={50} prefix="$" />
          </FlowStep>
          <FlowWire label="$8,775 + $500 = $9,275" />
          <FlowStep number={4} title="Shortfall by class">
            <Row label="US">
              <span className="text-warning">over $1,935</span>
            </Row>
            <Row label="Intl">short $580</Row>
            <Row label="Bonds">short $1,855</Row>
            <MathPanel open={showMath} lines={SHORTFALL_MATH} />
          </FlowStep>
          <FlowWire />
          <FlowStep number={5} title="Buy this" variant="result" right={<Pill>Copy</Pill>}>
            <div className="flex flex-wrap items-end gap-x-7 gap-y-3">
              <div>
                <div className="flex items-center font-mono text-result-sm font-semibold tracking-tight sm:text-result">
                  VXUS x5
                  {!showMath && <InfoPeek label="Show the math for VXUS x5" lines={VXUS_PEEK} />}
                </div>
                <div className="mt-1.5 font-mono text-row text-muted-foreground">$425</div>
              </div>
              <div>
                <div className="font-mono text-result-sm font-semibold tracking-tight sm:text-result">BND x1</div>
                <div className="mt-1.5 font-mono text-row text-muted-foreground">$70</div>
              </div>
              <div className="font-mono text-figure font-semibold text-muted-foreground">$5 left</div>
            </div>
            <MathPanel open={showMath} lines={BUY_MATH} />
          </FlowStep>
          <FlowWire />
          <FlowStep number={6} title="After">
            <Row label="US">
              <span className="text-warning">80.9%</span> <span className="text-muted-foreground">/ 60%</span>
            </Row>
            <Row label="Intl">
              18.3% <span className="text-muted-foreground">/ 20%</span>
            </Row>
            <Row label="Bonds">
              <span className="text-warning">0.8%</span> <span className="text-muted-foreground">/ 20%</span>
            </Row>
            <MathPanel open={showMath} lines={AFTER_MATH} />
          </FlowStep>
        </Flow>
        <CheckIt items={CHECK_IT} className="flex-[1_1_16rem]" />
      </div>
    </div>
  );
}

export function FlowSection({ idPrefix }: FlowSectionProps) {
  const [toggleOn, setToggleOn] = useState(true);
  const [sample, setSample] = useState(60);
  const [invalidSample, setInvalidSample] = useState(120);
  const panelId = `${idPrefix}-flow-panel`;

  return (
    <DemoSection
      title="Flow"
      intro="Marigold flow parts from components/flow: numbered steps, wires, slider rows and shown math. Every part is controlled by props and computes nothing."
    >
      <DemoBlock title="Flow and FlowStep" icon={ListOrdered}>
        <DemoEntry
          name="Variants: default, selected, result"
          description={<><Code>Flow</Code> is an ordered list; each <Code>FlowStep</Code> is a list item with a badge, a title and an optional right slot. Only steps and the primary button carry the hard shadow.</>}
        >
          <Flow aria-label="Step variants">
            <FlowStep number={1} title="Default" right={<Pill>Edit</Pill>}>
              <Row label="Rows">mono figures</Row>
            </FlowStep>
            <FlowWire />
            <FlowStep number={2} title="Selected" variant="selected">
              <Row label="aria-current">step</Row>
            </FlowStep>
            <FlowWire label="$1,000" />
            <FlowStep number={3} title="Result" variant="result">
              <div className="font-mono text-result-sm font-semibold sm:text-result">$1,000</div>
              <div className="font-mono text-row text-muted-foreground">muted text on the fill</div>
            </FlowStep>
          </Flow>
        </DemoEntry>
      </DemoBlock>

      <DemoBlock title="FlowWire" icon={Cable}>
        <DemoEntry name="Without a label" description="Hidden from screen readers.">
          <ol className="m-0 list-none p-0">
            <FlowWire />
          </ol>
        </DemoEntry>
        <DemoEntry name="With a label" description="The value carried to the next step, in mono on a yellow chip.">
          <ol className="m-0 list-none p-0">
            <FlowWire label="$8,775 + $500 = $9,275" />
          </ol>
        </DemoEntry>
      </DemoBlock>

      <DemoBlock title="SliderRow" icon={Sliders}>
        <DemoEntry name="Default" description="Tab into the slider or the box to see the focus state: a 2px ink edge on the box, the ring on the thumb.">
          <SliderRow name={`${idPrefix}-row-default`} label="US stocks" value={sample} onChange={setSample} min={0} max={100} suffix="%" />
        </DemoEntry>
        <DemoEntry name="Invalid">
          <SliderRow
            name={`${idPrefix}-row-invalid`}
            label="Bonds"
            value={invalidSample}
            onChange={setInvalidSample}
            min={0}
            max={150}
            suffix="%"
            error={invalidSample > 100 ? 'Targets add up to more than 100%.' : undefined}
            invalid={invalidSample > 100}
          />
        </DemoEntry>
        <DemoEntry name="Disabled">
          <SliderRow name={`${idPrefix}-row-disabled`} label="Deposit" value={500} onChange={() => undefined} min={0} max={2000} step={50} prefix="$" disabled />
        </DemoEntry>
      </DemoBlock>

      <DemoBlock title="MathPanel and ShowMathToggle" icon={Calculator}>
        <DemoEntry
          name="ShowMathToggle controlling a MathPanel"
          description={<>A <Code>role=&quot;switch&quot;</Code> button; the panel renders only while <Code>open</Code> is true.</>}
        >
          <ShowMathToggle checked={toggleOn} onCheckedChange={setToggleOn} aria-controls={panelId} />
          <MathPanel id={panelId} open={toggleOn} lines={SHORTFALL_MATH} />
        </DemoEntry>
        <DemoEntry name="Disabled switch">
          <ShowMathToggle checked={false} onCheckedChange={() => undefined} disabled />
        </DemoEntry>
      </DemoBlock>

      <DemoBlock title="InfoPeek" icon={Info}>
        <DemoEntry name="Closed and open" description="Escape or a click outside closes it; it slides sideways to stay on screen.">
          <div className="flex items-center justify-between gap-4 text-row">
            <span className="flex items-center">
              short $580
              <InfoPeek label="Show the math for Intl" lines={[{ expression: '20% x 9,275 = 1,855 - 1,275', result: '580' }]} />
            </span>
            <span className="flex items-center">
              near the edge
              <InfoPeek label="Show the math for the edge sample" lines={VXUS_PEEK} />
            </span>
          </div>
        </DemoEntry>
      </DemoBlock>

      <DemoBlock title="CheckIt" icon={SquareCheck}>
        <DemoEntry name="Links to the code, the tests and the sources" description="External links open in a new tab with rel=&quot;noopener noreferrer&quot;.">
          <CheckIt items={CHECK_IT} />
        </DemoEntry>
      </DemoBlock>

      <DemoBlock title="Composed: the rebalancer flow" icon={Workflow}>
        <DemoEntry name="Static figures from the approved mockup" description="Nothing here is computed: moving a slider does not change the steps below it.">
          <RebalancerExample idPrefix={idPrefix} />
        </DemoEntry>
      </DemoBlock>
    </DemoSection>
  );
}

export default FlowSection;
