import type { Route } from 'next';
import { PillLink } from '@/components/flow/parts';
import SiteShell from '@/components/site/SiteShell';
import { FRONT_DOOR, SITE_NAV } from '@/components/site/siteNav';
import { ButtonDots, buttonVariants } from '@/components/ui/button';
import { calculatorHref } from '@/lib/calculators/registry';
import { cn } from '@/lib/utils';
import Link from 'next/link';

export default function NotFound() {
  // A root not-found renders under the root layout only, so it brings the site shell itself.
  return (
    <SiteShell>
      <h1 className="text-display-sm font-bold tracking-[-0.03em] sm:text-display">Page not found</h1>
      <p className="mt-7">
        <Link href="/" className={cn(buttonVariants(), 'h-auto px-4.5 py-2 text-body font-semibold')}>
          Home
          <ButtonDots />
        </Link>
      </p>
      <nav aria-label="Site pages" className="mt-5.5">
        <ul className="flex flex-wrap gap-2">
          <li>
            <PillLink href={FRONT_DOOR.href} className="text-foreground">{FRONT_DOOR.label}</PillLink>
          </li>
          {SITE_NAV.map(({ id, label }) => (
            <li key={id}>
              <PillLink href={calculatorHref(id) as Route} className="text-foreground">{label}</PillLink>
            </li>
          ))}
        </ul>
      </nav>
    </SiteShell>
  );
}
