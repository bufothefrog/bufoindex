/**
 * Button: the primary variant presses into its shadow and carries the three
 * decorative dots that leave it on release; no other variant has them.
 */

import React from 'react';
import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { Button, ButtonDots, buttonVariants } from '@/components/ui/button';

function dots(el: HTMLElement): HTMLElement[] {
  return Array.from(el.querySelectorAll<HTMLElement>('[data-button-dots]'));
}

describe('Button', () => {
  it('gives the primary variant three hidden dots and the key press', () => {
    render(<Button>Try again</Button>);
    const button = screen.getByRole('button', { name: 'Try again' });
    const [group, ...more] = dots(button);
    expect(more).toHaveLength(0);
    expect(group).toHaveAttribute('aria-hidden', 'true');
    expect(group.querySelectorAll('i')).toHaveLength(3);
    expect(group).toHaveTextContent('');
    expect(button).toHaveClass('key-press', 'shadow-hard', 'relative');
  });

  it.each(['destructive', 'outline', 'secondary', 'ghost', 'link'] as const)('draws no dots on %s', (variant) => {
    render(<Button variant={variant}>Go</Button>);
    const button = screen.getByRole('button', { name: 'Go' });
    expect(dots(button)).toHaveLength(0);
    expect(button).not.toHaveClass('key-press');
  });

  it('lets a link drawn as the primary button carry the dots', () => {
    render(
      <a href="#top" className={buttonVariants()}>
        Home
        <ButtonDots />
      </a>
    );
    const link = screen.getByRole('link', { name: 'Home' });
    expect(dots(link)).toHaveLength(1);
    expect(link).toHaveClass('key-press');
  });
});
