import type { Route } from 'next';
import Link from 'next/link';
import type { ReactNode } from 'react';
import { FLOW_BOX_CALCULATOR, FLOW_BOXES, type FlowBoxId } from '@/lib/calculators/home';
import { calculatorHref } from '@/lib/calculators/registry';
import type { CalculatorId } from '@/lib/calculators/types';
import { cn } from '@/lib/utils';
import { activeHandlers, type SetActive } from './activeHandlers';

export type MoneyFlowDiagramProps = {
  /** Each box's value line; a box with none shows its name only. */
  values: Readonly<Record<FlowBoxId, string | null>>;
  /** The calculator whose box fills yellow; none when null. */
  active?: CalculatorId | null;
  /** True while the wires' dots flow. */
  flowing?: boolean;
  /** Told when the pointer or keyboard focus enters or leaves a calculator's box. */
  onActive?: SetActive;
  className?: string;
};

type GraphProps = Required<Pick<MoneyFlowDiagramProps, 'values' | 'active' | 'flowing' | 'onActive'>>;

const BOX = { w: 200, h: 70 } as const;

// One row, as in the drawing: Paycheck to Invest, then Rebalance over Leverage, both into Retirement.
const AT: Record<FlowBoxId, { x: number; y: number }> = {
  paycheck: { x: 0, y: 55 },
  invest: { x: 290, y: 55 },
  rebalance: { x: 580, y: 5 },
  leverage: { x: 580, y: 105 },
  retirement: { x: 860, y: 55 },
};
const WIRES = [
  'M200 90 H290',
  'M490 90 C535 90 535 40 580 40',
  'M490 90 C535 90 535 140 580 140',
  'M780 40 C820 40 820 90 860 90',
  'M780 140 C820 140 820 90 860 90',
];

const FOCUS = 'focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ink';

/** A box's name and value, as one phrase for its link. */
function boxName(label: string, value: string | null): string {
  return value ? `${label}, ${value}` : label;
}

function WideGraph({ values, active, flowing, onActive }: GraphProps) {
  return (
    <svg viewBox="0 0 1060 180" role="list" className="hidden h-auto w-full overflow-visible lg:block">
      {FLOW_BOXES.map(({ id, label }) => {
        const value = values[id];
        const { x, y } = AT[id];
        const calculator = FLOW_BOX_CALCULATOR[id];
        const lit = calculator !== null && calculator === active;
        const box = (
          <>
            <rect
              x={x}
              y={y}
              width={BOX.w}
              height={BOX.h}
              rx="12"
              strokeWidth="1.5"
              className={cn('color-ease stroke-ink', lit ? 'fill-highlight' : 'fill-card')}
            />
            {/* A box without a value centres its name. */}
            <g className={cn('color-ease', lit ? 'fill-highlight-foreground' : 'fill-foreground')}>
              <text x={x + 18} y={value ? y + 30 : y + BOX.h / 2 + 6} className="font-sans" fontSize="15" fontWeight="600">
                {label}
              </text>
              {value ? (
                <text x={x + 18} y={y + 52} className="font-mono" fontSize="12.5" fontWeight="500">
                  {value}
                </text>
              ) : null}
            </g>
          </>
        );
        return (
          <g key={id} role="listitem">
            {calculator ? (
              <Link
                href={calculatorHref(calculator) as Route}
                aria-label={boxName(label, value)}
                data-active={lit}
                className={FOCUS}
                {...activeHandlers(calculator, onActive)}
              >
                {box}
              </Link>
            ) : (
              <g aria-label={boxName(label, value)} role="img">
                {box}
              </g>
            )}
          </g>
        );
      })}
      <g
        aria-hidden="true"
        strokeWidth="2"
        strokeDasharray="2 5"
        fill="none"
        className={cn('wire-dash stroke-ink', flowing && 'motion-safe:animate-flow-dash')}
      >
        {WIRES.map((d) => (
          <path key={d} d={d} />
        ))}
      </g>
    </svg>
  );
}

/** Phones and tablets: the five boxes stacked, joined by dotted wires. */
function BoxList({ values, active, flowing, onActive }: GraphProps) {
  const boxClass = 'flex flex-wrap items-baseline justify-between gap-x-2.5 rounded-lg border-[1.5px] border-ink px-3.5 py-2.5';
  return (
    <ol className="lg:hidden">
      {FLOW_BOXES.map(({ id, label }, index) => {
        const calculator = FLOW_BOX_CALCULATOR[id];
        const lit = calculator !== null && calculator === active;
        const content: ReactNode = (
          <>
            <span className="text-body font-semibold">{label}</span>
            {values[id] ? <span className="ml-auto font-mono text-chip">{values[id]}</span> : null}
          </>
        );
        return (
          <li key={id}>
            {index > 0 ? (
              <span
                aria-hidden="true"
                className={cn('ml-5.5 block h-4.5 w-0.5 wire-squares', flowing && 'motion-safe:animate-flow-fall')}
              />
            ) : null}
            {calculator ? (
              <Link
                href={calculatorHref(calculator) as Route}
                data-active={lit}
                className={cn(
                  boxClass,
                  'color-ease',
                  FOCUS,
                  lit ? 'bg-highlight text-highlight-foreground' : 'bg-card'
                )}
                {...activeHandlers(calculator, onActive)}
              >
                {content}
              </Link>
            ) : (
              <div className={cn(boxClass, 'bg-card')}>{content}</div>
            )}
          </li>
        );
      })}
    </ol>
  );
}

const NO_ACTIVE: SetActive = () => {};

/** Paycheck to Invest, then Rebalance and Leverage, both into Retirement, each box with its value; a calculator's box links to it. */
export default function MoneyFlowDiagram({
  values,
  active = null,
  flowing = false,
  onActive = NO_ACTIVE,
  className,
}: MoneyFlowDiagramProps) {
  const graph = { values, active, flowing, onActive };
  return (
    <figure className={cn('rounded-lg border-2 border-ink bg-card p-4 shadow-hard lg:p-5.5', className)}>
      <WideGraph {...graph} />
      <BoxList {...graph} />
      <figcaption className="sr-only">
        Paycheck flows to Invest. Invest feeds Rebalance and Leverage, and both feed Retirement.
      </figcaption>
    </figure>
  );
}
