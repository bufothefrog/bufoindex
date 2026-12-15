import type { Metadata } from 'next';
import HomeResults from './components/HomeResults';

export const metadata: Metadata = {
  title: { absolute: 'BufoIndex' },
  description:
    'Personal-finance calculators that show the math: paycheck allocation, retirement, rebalancing, and a leveraged versus plain index fund.',
};

export default function HomePage() {
  return (
    <>
      <h1 className="mt-2 max-w-190 text-display-sm font-bold tracking-[-0.03em] sm:text-display">Run the numbers</h1>
      <HomeResults className="mt-9" />
    </>
  );
}
