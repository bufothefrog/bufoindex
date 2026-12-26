/** The 404 page: the headline, a Home button, then every calculator in site order. */

import React from 'react';
import { describe, expect, it, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import NotFound from '@/app/not-found';

vi.mock('next/navigation', () => ({ usePathname: () => '/missing' }));

describe('not-found page', () => {
  it('shows the headline and a Home link', () => {
    render(<NotFound />);
    expect(screen.getByRole('heading', { level: 1, name: 'Page not found' })).toBeTruthy();
    const main = screen.getByRole('main');
    expect(within(main).getByRole('link', { name: 'Home' }).getAttribute('href')).toBe('/');
  });

  it('links to Priorities and the four calculators in site order, named as in the header menu', () => {
    render(<NotFound />);
    const nav = screen.getByRole('navigation', { name: 'Site pages' });
    const links = within(nav).getAllByRole('link');
    expect(links.map((link) => link.textContent)).toEqual(['Priorities', 'Paycheck', 'Rebalance', 'Leverage', 'Retirement']);
    expect(links.map((link) => link.getAttribute('href'))).toEqual([
      '/tools/priorities',
      '/tools/paycheck-allocator',
      '/tools/portfolio-rebalancing-calculator',
      '/tools/leverage-comparison',
      '/tools/retirement-calculator',
    ]);
  });

  it('brings the site header and footer', () => {
    render(<NotFound />);
    expect(screen.getByRole('navigation', { name: 'Calculators' })).toBeTruthy();
    expect(screen.getByText('Not tax or investment advice.')).toBeTruthy();
  });
});
