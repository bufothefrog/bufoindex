'use client';

import React, { useState } from 'react';
import {
  AccountHeading,
  AddLink,
  Bar,
  Chip,
  ChipLink,
  CopyPill,
  Flow,
  FlowAdd,
  FlowNext,
  FlowStep,
  FlowWire,
  InfoPeek,
  MathPanel,
  MoneySliderRow,
  Pill as FlowPill,
  PillLink,
  RollingText,
  Row as FlowRow,
  SettingChips,
  ShowMathToggle,
  SliderRow,
  TextButton,
  UpdatingDots,
  type MathLine,
} from '@/components/flow';
import { Button } from '@/components/ui/button';
import { Code, DemoBlock, DemoEntry, DemoSection } from './DemoBlock';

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

/** Fixture figures for the RollingText entry. */
const FIGURES = ['$1,027', '$1,047', '$987', '$1,987'];

/** The shapes a line can take: plain, "expression = result", a result without "=", text after the result. */
const LINE_SHAPES: readonly MathLine[] = [
  { expression: 'US over', result: '$3,860', equals: false },
  { expression: 'floor( 3,860 / 375 )', result: '10' },
  { expression: '10 x $375', result: '$3,750', after: 'freed' },
  'Roth IRA: no tax on a sale',
  { note: 'a note is a sentence in words; it wraps onto more lines instead of running past the panel edge' },
];

/** Lines grouped under heading lines, one group per trade in the engine's order. */
const GROUPED_MATH: readonly MathLine[] = [
  { heading: '1  Roth IRA  sell VTI' },
  { expression: 'US over', result: '$3,860', equals: false },
  { expression: 'floor( 3,860 / 375 )', result: '10' },
  { expression: '10 x $375', result: '$3,750', after: 'freed' },
  { heading: '2  Roth IRA  buy VXUS' },
  { expression: 'Intl short', result: '$2,110', equals: false },
  { expression: 'floor( min(4,250, 2,110) / 85 )', result: '13' },
  { expression: '13 x $85', result: '$1,105' },
];

const VXUS_PEEK: readonly MathLine[] = [
  'Intl short $580, cash $500',
  { expression: 'floor(min(500, 580) / 85)', result: '5' },
  { expression: '5 x $85', result: '$425' },
  'cash left $75',
];

/** A step row in the gallery: the shared Row at the row size, no rule above the first. */
function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <FlowRow label={label} className="text-row first:border-t-0">
      {children}
    </FlowRow>
  );
}

/** The shared header pill, inert in the gallery. */
function Pill({ children }: { children: React.ReactNode }) {
  return <FlowPill>{children}</FlowPill>;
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
      <div className="mx-auto w-full max-w-[720px]">
        <Flow aria-label="Rebalancing steps" className="min-w-0">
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
      </div>
    </div>
  );
}

export function FlowSection({ idPrefix }: FlowSectionProps) {
  const [toggleOn, setToggleOn] = useState(true);
  const [sample, setSample] = useState(60);
  const [invalidSample, setInvalidSample] = useState(120);
  const [cash, setCash] = useState(1000);
  const [growing, setGrowing] = useState(3000);
  const [chipOn, setChipOn] = useState(false);
  const [figure, setFigure] = useState(0);
  const [panelOpen, setPanelOpen] = useState(false);
  const [chipOpen, setChipOpen] = useState(false);
  const [picked, setPicked] = useState('traditional');
  const [guided, setGuided] = useState({ shown: 1, open: 0, fresh: 0 });
  const panelId = `${idPrefix}-flow-panel`;

  return (
    <DemoSection
      title="Flow"
      intro="Marigold flow parts from components/flow: numbered steps, wires, slider rows and shown math. Every part is controlled by props and computes nothing."
    >
      <DemoBlock title="Flow and FlowStep">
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
        <DemoEntry
          name="In a calculator's color"
          description={<>Inside <Code>data-calculator</Code> the highlight is that calculator&apos;s color: here Leverage&apos;s.</>}
        >
          <div data-calculator="leverage">
            <Flow aria-label="A step in Leverage's color">
              <FlowStep number={1} title="Result" variant="result">
                <div className="font-mono text-result-sm font-semibold sm:text-result">202 of 500</div>
              </FlowStep>
            </Flow>
            <Button className="mt-3 h-auto px-4.5 py-2 text-body font-semibold">Run again</Button>
          </div>
        </DemoEntry>
      </DemoBlock>

      <DemoBlock title="Guided flow">
        <DemoEntry
          name="FlowNext and FlowAdd"
          description={<>A guided page reveals its stages one at a time: <Code>FlowNext</Code> at the bottom of the last stage, then one <Code>FlowAdd</Code> (&quot;+ name&quot;) under the last open what-if. A revealed <Code>FlowStep</Code> takes <Code>appear</Code> (it fades and slides in) and <Code>focusOnMount</Code> (focus moves to its title). The page keeps how far a visitor got (<Code>useGuide</Code>).</>}
        >
          <Flow aria-label="A guided flow">
            <FlowStep number={1} title="Goal">
              <Row label="Retire at">65</Row>
              {guided.shown === 1 && <FlowNext onClick={() => setGuided({ shown: 2, open: 0, fresh: 1 })} />}
            </FlowStep>
            {guided.shown > 1 && (
              <>
                <FlowWire label="40 years saving" className={guided.fresh === 1 ? 'panel-open' : undefined} />
                <FlowStep number={2} title="Answer" variant="result" appear={guided.fresh === 1} focusOnMount={guided.fresh === 1}>
                  <div className="font-mono text-result-sm font-semibold sm:text-result">1,000 of 1,000</div>
                </FlowStep>
                {guided.open > 0 && (
                  <>
                    <FlowWire className={guided.fresh === 2 ? 'panel-open' : undefined} />
                    <FlowStep number="+1" title="Year by year" appear={guided.fresh === 2} focusOnMount={guided.fresh === 2}>
                      <TextButton onClick={() => setGuided({ shown: 1, open: 0, fresh: 0 })}>Start over</TextButton>
                    </FlowStep>
                  </>
                )}
                {guided.open === 0 && (
                  <>
                    <FlowWire className={guided.fresh === 1 ? 'panel-open' : undefined} />
                    <FlowAdd name="Year by year" appear={guided.fresh === 1} onClick={() => setGuided({ shown: 2, open: 1, fresh: 2 })} />
                  </>
                )}
              </>
            )}
          </Flow>
        </DemoEntry>
      </DemoBlock>

      <DemoBlock title="FlowWire">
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
        <DemoEntry
          name="Flowing"
          description={<>The dots always flow, one gap a second. They stand still under reduced motion and when the footer&apos;s Pause motion is on.</>}
        >
          <Flow aria-label="Flowing wires">
            <FlowWire />
            <FlowWire label="$1,000" />
          </Flow>
        </DemoEntry>
      </DemoBlock>

      <DemoBlock title="Motion">
        <DemoEntry
          name="RollingText"
          description={<>A result figure&apos;s changed characters slide up into place; the rest stay still. Screen readers get the whole string; at rest it is plain text.</>}
        >
          <div className="font-mono text-result-sm font-semibold sm:text-result">
            <RollingText text={FIGURES[figure % FIGURES.length]} />
          </div>
          <Button onClick={() => setFigure(figure + 1)} className="mt-3 h-auto px-4.5 py-2 text-body font-semibold">
            Run again
          </Button>
        </DemoEntry>
        <DemoEntry
          name="UpdatingDots"
          description={<>In place of the word while a run is on its way; screen readers hear &quot;updating&quot;. Under reduced motion the dots sit still.</>}
        >
          <span role="status" className="font-mono text-chip">
            <UpdatingDots />
          </span>
        </DemoEntry>
        <DemoEntry
          name="Press and panel-open"
          description={<>Chips and pills shrink while pressed (<Code>press-shrink</Code>), text buttons dip (<Code>press-dip</Code>), a slider thumb grows while held; a panel opened in place fades in and slides down (<Code>panel-open</Code>).</>}
        >
          <Chip aria-expanded={panelOpen} filled={panelOpen} onClick={() => setPanelOpen(!panelOpen)}>
            Panel
          </Chip>
          {panelOpen && (
            <div className="panel-open mt-3 rounded-lg border-2 border-ink px-5 py-4 text-row">
              <FlowRow label="Opened in place">$1,000</FlowRow>
            </div>
          )}
        </DemoEntry>
      </DemoBlock>

      <DemoBlock title="SliderRow">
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
        <DemoEntry name="Typed past the slider" description={<><Code>inputMax</Code> lets a typed amount pass the slider&apos;s <Code>max</Code>; the thumb then rests at the end.</>}>
          <SliderRow name={`${idPrefix}-row-input-max`} label="Brokerage" value={cash} onChange={setCash} min={0} max={2000} inputMax={1_000_000} step={10} prefix="$" />
        </DemoEntry>
        <DemoEntry name="With an action" description={<><Code>action</Code> adds a fourth column after the typed value, e.g. a Remove button.</>}>
          <SliderRow
            name={`${idPrefix}-row-action`}
            label="Cash"
            value={0}
            onChange={() => undefined}
            min={0}
            max={100}
            suffix="%"
            action={<button type="button" className="min-h-8 px-1 text-math text-muted-foreground hover:text-foreground">Remove</button>}
          />
        </DemoEntry>
        <DemoEntry name="Disabled">
          <SliderRow name={`${idPrefix}-row-disabled`} label="Deposit" value={500} onChange={() => undefined} min={0} max={2000} step={50} prefix="$" disabled />
        </DemoEntry>
      </DemoBlock>

      <DemoBlock title="Small controls">
        <DemoEntry name="Chip" description={<>Outlined; <Code>filled</Code> marks the picked one of a set; <Code>pressed</Code> says an on/off state; <Code>aria-expanded</Code> marks a chip that opens a panel.</>}>
          <div className="flex flex-wrap gap-2">
            {[['traditional', 'Traditional'], ['roth', 'Roth'], ['split', 'Split']].map(([value, label]) => (
              <Chip key={value} pressed={picked === value} filled={picked === value} onClick={() => setPicked(value)}>
                {label}
              </Chip>
            ))}
            <Chip pressed={chipOn} onClick={() => setChipOn(!chipOn)}>
              Invested
            </Chip>
            <Chip aria-expanded={chipOpen} filled={chipOpen} onClick={() => setChipOpen(!chipOpen)}>
              Age 30
            </Chip>
          </div>
        </DemoEntry>
        <DemoEntry name="ChipLink" description={<>A chip drawn as an in-page link; its <Code>href</Code> is an anchor.</>}>
          <div className="flex flex-wrap gap-2">
            <ChipLink href="#main-content">Core 4</ChipLink>
            <ChipLink href="#main-content">Intermediate 4</ChipLink>
          </div>
        </DemoEntry>
        <DemoEntry name="Pill and CopyPill" description={<>The step header&apos;s small button; <Code>CopyPill</Code> copies its <Code>text</Code> and says Copied for two seconds.</>}>
          <div className="flex flex-wrap gap-2">
            <Pill>Open</Pill>
            <CopyPill text="401(k) 4% -> 6%: $80" />
            <PillLink href="/tools/retirement-calculator/methodology">Open</PillLink>
          </div>
        </DemoEntry>
        <DemoEntry name="SettingChips" description="The setting chips under a flow title: each opens one panel under the row; Escape or a second tap closes it.">
          <SettingChips
            panels={[
              { id: 'demo-age', chip: 'Age 30', name: 'Age', content: () => <p className="text-row">The panel&apos;s fields.</p> },
              { id: 'demo-assumptions', chip: 'Assumptions', name: 'Assumptions', content: () => <p className="text-row">Another panel.</p> },
            ]}
          />
        </DemoEntry>
        <DemoEntry name="TextButton and AddLink" description="Muted text buttons: Done and Remove on an open row, the add link at the bottom of a step.">
          <div className="flex items-center gap-4">
            <TextButton>Done</TextButton>
            <TextButton>Remove</TextButton>
          </div>
          <AddLink>+ Add account or debt</AddLink>
        </DemoEntry>
        <DemoEntry name="Row and AccountHeading" description="A label and a mono figure over a hairline; an account name with its tax tag.">
          <AccountHeading name="Roth IRA" tag="tax-free" />
          <FlowRow label="Roth IRA">$200 a month</FlowRow>
        </DemoEntry>
        <DemoEntry name="Bar" description={<>An ink fill on a hairline track; <Code>marker</Code> adds a target tick.</>}>
          <div className="space-y-3">
            <Bar fraction={0.313} label="Today, 31% of the longer bar" />
            <Bar fraction={0.81} marker={0.6} label="US 81% after, target 60%" />
          </div>
        </DemoEntry>
        <DemoEntry name="MoneySliderRow" description="A dollar slider with no upper bound: it spans twice the amount, at least its floor, and grows when a typed amount passes it.">
          <MoneySliderRow name={`${idPrefix}-row-growing`} label="Bills a month" value={growing} onChange={setGrowing} min={0} floor={8000} />
        </DemoEntry>
      </DemoBlock>

      <DemoBlock title="MathPanel and ShowMathToggle">
        <DemoEntry
          name="ShowMathToggle controlling a MathPanel"
          description={<>A <Code>role=&quot;switch&quot;</Code> button; the panel renders only while <Code>open</Code> is true.</>}
        >
          <ShowMathToggle checked={toggleOn} onCheckedChange={setToggleOn} aria-controls={panelId} />
          <MathPanel id={panelId} open={toggleOn} lines={SHORTFALL_MATH} />
        </DemoEntry>
        <DemoEntry name="Line shapes" description={<>A plain line; <Code>expression = result</Code>; <Code>equals: false</Code> for a result without &quot;=&quot;; <Code>after</Code> for text after the result.</>}>
          <MathPanel open lines={LINE_SHAPES} />
        </DemoEntry>
        <DemoEntry name="Heading lines" description={<>A <Code>{'{ heading }'}</Code> line opens a group: semibold, its spaces kept, with room above it.</>}>
          <MathPanel open lines={GROUPED_MATH} />
        </DemoEntry>
        <DemoEntry name="Disabled switch">
          <ShowMathToggle checked={false} onCheckedChange={() => undefined} disabled />
        </DemoEntry>
      </DemoBlock>

      <DemoBlock title="InfoPeek">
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
        <DemoEntry name="Opening to the right" description={<><Code>side=&quot;right&quot;</Code> opens beside the button, the arrow on its left edge, for a trade line in a result step; it opens below when the right side has no room.</>}>
          <span className="flex items-center font-mono text-trade-sm font-semibold sm:text-trade">
            VTI x10
            <InfoPeek label="Show the math for Sell VTI x10, opening right" lines={LINE_SHAPES} side="right" />
          </span>
        </DemoEntry>
      </DemoBlock>

      <DemoBlock title="Composed: the rebalancer flow">
        <DemoEntry name="Static figures from the approved mockup" description="Nothing here is computed: moving a slider does not change the steps below it.">
          <RebalancerExample idPrefix={idPrefix} />
        </DemoEntry>
      </DemoBlock>
    </DemoSection>
  );
}

export default FlowSection;
