/**
 * CheckIt: a titled list of where to check a result; external links open in
 * a new tab with safe rel attributes, plain values stay text.
 */

import React from 'react';
import { render, screen, within } from '@testing-library/react';
import { describe, it, expect } from 'vitest';
import { CheckIt } from '@/components/flow';

const ITEMS = [
  { label: 'Rule', value: 'portfolioRebalancing.ts', href: 'https://example.com/rule.ts' },
  { label: 'Tests', value: 'portfolioRebalancing.test.ts', href: 'https://example.com/rule.test.ts' },
  { label: 'Rounding', value: 'whole shares, down' },
] as const;

describe('CheckIt', () => {
  it('renders a named section titled "Check it" with one row per item', () => {
    render(<CheckIt items={ITEMS} />);
    const section = screen.getByRole('region', { name: 'Check it' });
    expect(within(section).getByRole('heading', { level: 3, name: 'Check it' })).toBeInTheDocument();
    expect(within(section).getAllByRole('listitem')).toHaveLength(3);
  });

  it('links each source with safe rel attributes in a new tab', () => {
    render(<CheckIt items={ITEMS} />);
    const links = screen.getAllByRole('link');
    expect(links).toHaveLength(2);
    const rule = screen.getByRole('link', { name: /portfolioRebalancing\.ts/ });
    expect(rule).toHaveAttribute('href', 'https://example.com/rule.ts');
    expect(rule).toHaveAttribute('target', '_blank');
    expect(rule).toHaveAttribute('rel', 'noopener noreferrer');
    expect(rule).toHaveAccessibleName('portfolioRebalancing.ts (opens in a new tab)');
    expect(screen.getByText('whole shares, down').tagName).toBe('SPAN');
  });

  it('takes another title and heading level', () => {
    render(<CheckIt items={ITEMS} title="Sources" headingLevel={2} />);
    expect(screen.getByRole('heading', { level: 2, name: 'Sources' })).toBeInTheDocument();
  });
});
