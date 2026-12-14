import { cn } from '@/lib/utils';

export type MoneyFlowDiagramProps = {
  className?: string;
};

type Box = { x: number; y: number; w: number; label: string };

const BOX_H = { wide: 60, tall: 56 } as const;

// Wide: one row, as in the mockup. Tall: the same graph stacked, for phones and tablets.
const WIDE_BOXES: Box[] = [
  { x: 0, y: 55, w: 200, label: 'Paycheck' },
  { x: 290, y: 55, w: 200, label: 'Invest' },
  { x: 580, y: 10, w: 200, label: 'Rebalance' },
  { x: 580, y: 100, w: 200, label: 'Leverage' },
  { x: 860, y: 55, w: 200, label: 'Retirement' },
];
const WIDE_WIRES = [
  'M200 85 H290',
  'M490 85 C535 85 535 40 580 40',
  'M490 85 C535 85 535 130 580 130',
  'M780 40 C820 40 820 85 860 85',
  'M780 130 C820 130 820 85 860 85',
];

const TALL_BOXES: Box[] = [
  { x: 0, y: 0, w: 300, label: 'Paycheck' },
  { x: 0, y: 100, w: 300, label: 'Invest' },
  { x: 0, y: 200, w: 140, label: 'Rebalance' },
  { x: 160, y: 200, w: 140, label: 'Leverage' },
  { x: 0, y: 300, w: 300, label: 'Retirement' },
];
const TALL_WIRES = [
  'M150 56 V100',
  'M150 156 C150 178 70 178 70 200',
  'M150 156 C150 178 230 178 230 200',
  'M70 256 C70 278 150 278 150 300',
  'M230 256 C230 278 150 278 150 300',
];

function Graph({ boxes, wires, boxHeight }: { boxes: Box[]; wires: string[]; boxHeight: number }) {
  return (
    <>
      <g className="fill-card stroke-ink" strokeWidth="1.5">
        {boxes.map((box) => (
          <rect key={box.label} x={box.x} y={box.y} width={box.w} height={boxHeight} rx="12" />
        ))}
      </g>
      <g className="stroke-ink" strokeWidth="2" strokeDasharray="2 5" fill="none">
        {wires.map((d) => (
          <path key={d} d={d} />
        ))}
      </g>
      <g className="fill-foreground font-sans" fontSize="15" fontWeight="600">
        {boxes.map((box) => (
          <text key={box.label} x={box.x + 18} y={box.y + boxHeight / 2 + 6}>
            {box.label}
          </text>
        ))}
      </g>
    </>
  );
}

/** Paycheck to Invest, then Rebalance and Leverage, both into Retirement. */
export default function MoneyFlowDiagram({ className }: MoneyFlowDiagramProps) {
  return (
    <figure className={cn('rounded-lg border-2 border-ink bg-card p-5.5 shadow-hard', className)}>
      <svg
        viewBox="0 0 1060 170"
        aria-hidden="true"
        className="hidden h-auto w-full overflow-visible lg:block"
      >
        <Graph boxes={WIDE_BOXES} wires={WIDE_WIRES} boxHeight={BOX_H.wide} />
      </svg>
      <svg
        viewBox="0 0 300 356"
        aria-hidden="true"
        className="mx-auto block h-auto w-full max-w-sm overflow-visible lg:hidden"
      >
        <Graph boxes={TALL_BOXES} wires={TALL_WIRES} boxHeight={BOX_H.tall} />
      </svg>
      <figcaption className="sr-only">
        Paycheck flows to Invest. Invest feeds Rebalance and Leverage, and both feed Retirement.
      </figcaption>
    </figure>
  );
}
