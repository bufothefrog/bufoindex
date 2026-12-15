/** The 404 page lists Home, then every calculator in site order. */

import React from 'react';
import { describe, expect, it, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import NotFound from '@/app/not-found';
import { ThemeProvider } from '@/contexts/ThemeContext';

vi.mock('next/navigation', () => ({ usePathname: () => '/missing' }));

describe('not-found page', () => {
  it('links home and to the four calculators in site order', () => {
    render(<NotFound />, { wrapper: ThemeProvider });
    const nav = screen.getByRole('navigation', { name: 'Site pages' });
    expect(within(nav).getAllByRole('link').map((link) => link.getAttribute('href'))).toEqual([
      '/',
      '/tools/paycheck-allocator',
      '/tools/portfolio-rebalancing-calculator',
      '/tools/leverage-comparison',
      '/tools/retirement-calculator',
    ]);
  });
});
