import { FLOW_BOXES, type FlowBoxId } from '@/lib/calculators/home';
import { cn } from '@/lib/utils';

export type MoneyFlowDiagramProps = {
  /** Each box's value line; a box with none shows its name only. */
  values: Readonly<Record<FlowBoxId, string | null>>;
  className?: string;
};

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

function WideGraph({ values }: Pick<MoneyFlowDiagramProps, 'values'>) {
  return (
    <svg viewBox="0 0 1060 180" aria-hidden="true" className="hidden h-auto w-full overflow-visible lg:block">
      <g className="fill-card stroke-ink" strokeWidth="1.5">
        {FLOW_BOXES.map(({ id }) => (
          <rect key={id} x={AT[id].x} y={AT[id].y} width={BOX.w} height={BOX.h} rx="12" />
        ))}
      </g>
      <g className="stroke-ink" strokeWidth="2" strokeDasharray="2 5" fill="none">
        {WIRES.map((d) => (
          <path key={d} d={d} />
        ))}
      </g>
      <g className="fill-foreground">
        {FLOW_BOXES.map(({ id, label }) => {
          const value = values[id];
          const { x, y } = AT[id];
          // A box without a value centres its name.
          return (
            <g key={id}>
              <text x={x + 18} y={value ? y + 30 : y + BOX.h / 2 + 6} className="font-sans" fontSize="15" fontWeight="600">
                {label}
              </text>
              {value ? (
                <text x={x + 18} y={y + 52} className="font-mono" fontSize="12.5" fontWeight="500">
                  {value}
                </text>
              ) : null}
            </g>
          );
        })}
      </g>
    </svg>
  );
}

/** Phones and tablets: the five boxes stacked, joined by dotted wires; on laptops it stays for screen readers. */
function BoxList({ values }: Pick<MoneyFlowDiagramProps, 'values'>) {
  return (
    <ol className="lg:sr-only">
      {FLOW_BOXES.map(({ id, label }, index) => (
        <li key={id}>
          {index > 0 ? <span aria-hidden="true" className="ml-5.5 block h-4.5 border-l-2 border-dotted border-ink" /> : null}
          <div className="flex flex-wrap items-baseline justify-between gap-x-2.5 rounded-lg border-[1.5px] border-ink bg-card px-3.5 py-2.5">
            <span className="text-body font-semibold">{label}</span>
            {values[id] ? <span className="ml-auto font-mono text-chip">{values[id]}</span> : null}
          </div>
        </li>
      ))}
    </ol>
  );
}

/** Paycheck to Invest, then Rebalance and Leverage, both into Retirement, each box with its value. */
export default function MoneyFlowDiagram({ values, className }: MoneyFlowDiagramProps) {
  return (
    <figure className={cn('rounded-lg border-2 border-ink bg-card p-4 shadow-hard lg:p-5.5', className)}>
      <WideGraph values={values} />
      <BoxList values={values} />
      <figcaption className="sr-only">
        Paycheck flows to Invest. Invest feeds Rebalance and Leverage, and both feed Retirement.
      </figcaption>
    </figure>
  );
}
