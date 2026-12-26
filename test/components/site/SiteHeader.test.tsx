/**
 * The new site header: the logo links home, the four calculators by their
 * short nav names, and aria-current on the current one.
 */

import React from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import SiteHeader from '@/components/site/SiteHeader';

const pathname = vi.hoisted(() => ({ current: '/' }));

vi.mock('next/navigation', () => ({
  usePathname: () => pathname.current,
}));

const NAV = [
  ['Priorities', '/tools/priorities'],
  ['Paycheck', '/tools/paycheck-allocator'],
  ['Rebalance', '/tools/portfolio-rebalancing-calculator'],
  ['Leverage', '/tools/leverage-comparison'],
  ['Retirement', '/tools/retirement-calculator'],
] as const;

beforeEach(() => {
  pathname.current = '/';
});

describe('SiteHeader', () => {
  it('links the logo home and lists Priorities, then the four calculators in order', () => {
    render(<SiteHeader />);
    const home = screen.getByRole('link', { name: 'BufoIndex' });
    expect(home).toHaveAttribute('href', '/');
    expect(home).toHaveAttribute('aria-current', 'page');

    const nav = screen.getByRole('navigation', { name: 'Calculators' });
    const links = within(nav).getAllByRole('link');
    expect(links.map((link) => [link.textContent, link.getAttribute('href')])).toEqual(NAV);
    for (const link of links) expect(link).not.toHaveAttribute('aria-current');
  });

  it('marks the current calculator, and its section on a page below it', () => {
    pathname.current = '/tools/portfolio-rebalancing-calculator';
    const { unmount } = render(<SiteHeader />);
    expect(screen.getByRole('link', { name: 'Rebalance' })).toHaveAttribute('aria-current', 'page');
    expect(screen.getByRole('link', { name: 'BufoIndex' })).not.toHaveAttribute('aria-current');
    expect(screen.getByRole('link', { name: 'Paycheck' })).not.toHaveAttribute('aria-current');
    unmount();

    pathname.current = '/tools/retirement-calculator/methodology';
    render(<SiteHeader />);
    expect(screen.getByRole('link', { name: 'Retirement' })).toHaveAttribute('aria-current', 'true');
  });

  it('has no theme toggle and no code link', () => {
    render(<SiteHeader />);
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /source/i })).not.toBeInTheDocument();
  });
});
