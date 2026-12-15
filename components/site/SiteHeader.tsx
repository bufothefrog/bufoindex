'use client';

import type { Route } from 'next';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import type { CalculatorId } from '@/lib/calculators/types';
import { calculatorHref } from '@/lib/calculators/registry';
import { cn } from '@/lib/utils';

export type SiteHeaderProps = {
  className?: string;
};

const NAV: ReadonlyArray<{ id: CalculatorId; label: string }> = [
  { id: 'paycheck', label: 'Paycheck' },
  { id: 'portfolio', label: 'Rebalance' },
  { id: 'leverage', label: 'Leverage' },
  { id: 'retirement', label: 'Retirement' },
];

/** "page" on the link's own route, "true" below it (the retirement methodology). */
function currentFor(pathname: string, href: string): 'page' | 'true' | undefined {
  if (pathname === href) return 'page';
  if (pathname.startsWith(`${href}/`)) return 'true';
  return undefined;
}

function LogoMark() {
  return (
    <svg width="22" height="22" viewBox="0 0 22 22" aria-hidden="true" className="shrink-0">
      <circle cx="5" cy="5" r="3.2" fill="none" stroke="currentColor" strokeWidth="1.8" />
      <circle cx="17" cy="11" r="3.2" fill="none" stroke="currentColor" strokeWidth="1.8" />
      <circle cx="5" cy="17" r="3.2" fill="currentColor" />
      <path d="M8 5.5 L14 10 M8 16.5 L14 12" stroke="currentColor" strokeWidth="1.8" />
    </svg>
  );
}

const FOCUS = 'rounded-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink';

export default function SiteHeader({ className }: SiteHeaderProps) {
  const pathname = usePathname() ?? '/';
  return (
    <header
      className={cn('flex flex-wrap items-center justify-between gap-x-5 gap-y-2.5 border-b border-ink px-7 py-3.5', className)}
    >
      <Link
        href="/"
        aria-current={pathname === '/' ? 'page' : undefined}
        className={`flex items-center gap-2 text-step leading-normal font-bold tracking-[-0.01em] text-foreground ${FOCUS}`}
      >
        <LogoMark />
        BufoIndex
      </Link>
      <nav aria-label="Calculators">
        <ul className="flex flex-wrap gap-x-3 gap-y-0.5 text-row min-[380px]:gap-x-4.5">
          {NAV.map(({ id, label }) => {
            const href = calculatorHref(id);
            return (
              <li key={id}>
                <Link
                  href={href as Route}
                  aria-current={currentFor(pathname, href)}
                  className={`text-muted-foreground hover:text-foreground aria-[current]:font-semibold aria-[current]:text-foreground ${FOCUS}`}
                >
                  {label}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>
    </header>
  );
}
