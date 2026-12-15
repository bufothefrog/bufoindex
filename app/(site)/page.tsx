import type { Metadata, Route } from 'next';
import Link from 'next/link';
import type { CalculatorId } from '@/lib/calculators/types';
import { calculatorHref } from '@/lib/calculators/registry';
import { cn } from '@/lib/utils';
import MoneyFlowDiagram from './components/MoneyFlowDiagram';

export const metadata: Metadata = {
  title: { absolute: 'BufoIndex' },
  description:
    'Personal-finance calculators that show the math: paycheck allocation, retirement, rebalancing, and a leveraged versus plain index fund.',
};

const TILES: ReadonlyArray<{ id: CalculatorId; question: string; example: string }> = [
  { id: 'paycheck', question: 'Where should each paycheck go?', example: '$2,550 -> 7 steps' },
  { id: 'retirement', question: 'Am I on track to retire?', example: '$1,540/mo -> 1,000 of 1,000' },
  { id: 'portfolio', question: 'What should my deposit buy?', example: '$500 -> VXUS x5, BND x1' },
  { id: 'leverage', question: 'Is a 2x fund worth it?', example: '$500/mo -> 202 of 500 behind' },
];

export default function HomePage() {
  return (
    <>
      <h1 className="mt-2 max-w-190 text-display font-bold tracking-[-0.03em]">
        Run the numbers on your next money move.
      </h1>
      <ul className="mt-9 grid grid-cols-[repeat(auto-fit,minmax(min(250px,100%),1fr))] gap-3.5">
        {TILES.map(({ id, question, example }, index) => (
          <li key={id} className="flex">
            <Link
              href={calculatorHref(id) as Route}
              className={cn(
                'block w-full rounded-lg border-2 border-ink px-5 py-4.5 shadow-hard',
                'focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ink',
                index === 0 ? 'bg-highlight text-highlight-foreground' : 'bg-card text-card-foreground'
              )}
            >
              <span className="mb-4.5 block text-tile font-semibold tracking-[-0.01em]">{question}</span>
              <span className="block font-mono text-body tabular-nums">{example}</span>
            </Link>
          </li>
        ))}
      </ul>
      <MoneyFlowDiagram className="mt-11" />
    </>
  );
}
