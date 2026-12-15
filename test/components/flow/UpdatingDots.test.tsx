/**
 * UpdatingDots: three decorative dots that pulse in turn, hidden from screen
 * readers, with the word kept for them; inside a status region the word is
 * what gets announced.
 */

import React from 'react';
import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { UpdatingDots } from '@/components/flow';

describe('UpdatingDots', () => {
  it('keeps "updating" for screen readers and hides the three dots from them', () => {
    const { container } = render(
      <span role="status">
        <UpdatingDots />
      </span>
    );
    expect(screen.getByRole('status')).toHaveTextContent('updating');
    expect(screen.getByText('updating')).toHaveClass('sr-only');
    const dots = container.querySelector('[data-updating-dots]');
    expect(dots).toHaveAttribute('aria-hidden', 'true');
    expect(dots?.children).toHaveLength(3);
    for (const dot of Array.from(dots?.children ?? [])) expect(dot).toHaveClass('motion-safe:animate-updating-dot');
  });

  it('takes another word', () => {
    render(<UpdatingDots label="running" />);
    expect(screen.getByText('running')).toHaveClass('sr-only');
  });
});
