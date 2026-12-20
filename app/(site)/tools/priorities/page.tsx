import type { Metadata } from 'next';
import PrioritiesPlanner from './components/PrioritiesPlanner';

// Not in the registry while it is a prototype: no menu entry, tile or sitemap line, and kept out of search.
export const metadata: Metadata = {
  title: 'Priorities',
  description: 'Which money lever is worth your time now, sized on your own numbers, and what can wait.',
  robots: { index: false },
};

export default function PrioritiesPage() {
  return <PrioritiesPlanner />;
}
