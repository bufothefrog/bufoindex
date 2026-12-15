/**
 * The home page: the headline, one link per calculator as a question tile,
 * and the money-flow diagram with a text alternative. Nothing else.
 */

import React from 'react';
import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import HomePage, { metadata } from '@/app/(site)/page';

describe('home page', () => {
  it('leads with the headline', () => {
    render(<HomePage />);
    expect(
      screen.getByRole('heading', { level: 1, name: 'Run the numbers on your next money move.' })
    ).toBeInTheDocument();
    expect(metadata.title).toEqual({ absolute: 'BufoIndex' });
  });

  it('has four question tiles, each one link straight to its calculator', () => {
    render(<HomePage />);
    const links = screen.getAllByRole('link');
    expect(links.map((link) => [link.textContent, link.getAttribute('href')])).toEqual([
      ['Where should each paycheck go?$2,550 -> 7 steps', '/tools/paycheck-allocator'],
      ['Am I on track to retire?$1,540/mo -> 1,000 of 1,000', '/tools/retirement-calculator'],
      ['What should my deposit buy?$500 -> VXUS x5, BND x1', '/tools/portfolio-rebalancing-calculator'],
      ['Is a 2x fund worth it?$500/mo -> 202 of 500 behind', '/tools/leverage-comparison'],
    ]);
  });

  it('describes the diagram in text and hides its drawing', () => {
    const { container } = render(<HomePage />);
    expect(
      screen.getByText('Paycheck flows to Invest. Invest feeds Rebalance and Leverage, and both feed Retirement.')
    ).toBeInTheDocument();
    const svgs = container.querySelectorAll('svg');
    expect(svgs.length).toBeGreaterThan(0);
    svgs.forEach((svg) => expect(svg).toHaveAttribute('aria-hidden', 'true'));
  });

  it('has no source code link and no extra sections', () => {
    render(<HomePage />);
    expect(screen.queryByRole('link', { name: /source/i })).not.toBeInTheDocument();
    expect(screen.queryAllByRole('heading')).toHaveLength(1);
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });
});
