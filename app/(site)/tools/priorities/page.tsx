import type { Metadata } from 'next';
import PrioritiesPlanner from './components/PrioritiesPlanner';

// Not in the registry yet: the menu, Home and the sitemap name it through FRONT_DOOR (components/site/siteNav.ts).
export const metadata: Metadata = {
  title: 'Priorities',
  description: 'Which money lever is worth your time now, sized on your own numbers, and what can wait.',
};

export default function PrioritiesPage() {
  return <PrioritiesPlanner />;
}
