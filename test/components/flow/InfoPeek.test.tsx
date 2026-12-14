/**
 * InfoPeek: an "i" button named for what it explains, which opens a popover
 * of math lines and closes on a second click, on Escape (focus back on the
 * button) and on a click or tap outside, but not on a click inside.
 */

import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, it, expect, vi } from 'vitest';
import { InfoPeek, type MathLine } from '@/components/flow';

const LINES: readonly MathLine[] = ['Intl short $580, cash $500', { expression: 'floor(min(500, 580) / 85)', result: '5' }];
const NAME = 'Show the math for VXUS x5';

function setup(props: Partial<React.ComponentProps<typeof InfoPeek>> = {}) {
  render(
    <div>
      <p>outside</p>
      <InfoPeek label={NAME} lines={LINES} footer={<a href="#all">All math</a>} {...props} />
    </div>
  );
  return screen.getByRole('button', { name: NAME });
}

describe('InfoPeek', () => {
  it('starts closed, with the popover hidden and controlled by the button', () => {
    const button = setup();
    expect(button).toHaveAttribute('aria-expanded', 'false');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    const popover = document.getElementById(button.getAttribute('aria-controls') ?? '');
    expect(popover).not.toBeNull();
    expect(popover).not.toBeVisible();
  });

  it('opens and closes by click', async () => {
    const user = userEvent.setup();
    const button = setup();
    await user.click(button);
    expect(button).toHaveAttribute('aria-expanded', 'true');
    const dialog = screen.getByRole('dialog', { name: NAME });
    expect(dialog).toHaveAttribute('id', button.getAttribute('aria-controls'));
    expect(dialog).toHaveTextContent('floor(min(500, 580) / 85) = 5');
    expect(dialog).toHaveTextContent('All math');
    await user.click(button);
    expect(button).toHaveAttribute('aria-expanded', 'false');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('closes on Escape and returns focus to the button', async () => {
    const user = userEvent.setup();
    const button = setup();
    await user.click(button);
    screen.getByRole('link', { name: 'All math' }).focus();
    await user.keyboard('{Escape}');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(button).toHaveFocus();
  });

  it('closes on a click outside but not on a click inside', async () => {
    const user = userEvent.setup();
    const button = setup();
    await user.click(button);
    fireEvent.pointerDown(screen.getByRole('dialog'));
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    await user.click(screen.getByText('outside'));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(button).toHaveAttribute('aria-expanded', 'false');
  });

  it('follows the open prop when controlled and reports changes', async () => {
    const user = userEvent.setup();
    const onOpenChange = vi.fn();
    const button = setup({ open: true, onOpenChange });
    expect(screen.getByRole('dialog', { name: NAME })).toBeInTheDocument();
    await user.click(button);
    expect(onOpenChange).toHaveBeenCalledWith(false);
    expect(screen.getByRole('dialog', { name: NAME })).toBeInTheDocument();
  });

  describe('side', () => {
    const setWidths = (viewport: number, popover: number) => {
      Object.defineProperty(document.documentElement, 'clientWidth', { configurable: true, value: viewport });
      vi.spyOn(HTMLElement.prototype, 'offsetWidth', 'get').mockReturnValue(popover);
    };
    afterEach(() => {
      vi.restoreAllMocks();
      Object.defineProperty(document.documentElement, 'clientWidth', { configurable: true, value: 0 });
    });

    it('opens below by default', async () => {
      const user = userEvent.setup();
      setWidths(1280, 200);
      await user.click(setup());
      expect(screen.getByRole('dialog')).toHaveAttribute('data-side', 'below');
      expect(screen.getByRole('dialog')).toHaveClass('top-full');
    });

    it('opens to the right when there is room', async () => {
      const user = userEvent.setup();
      setWidths(1280, 200);
      await user.click(setup({ side: 'right' }));
      const dialog = screen.getByRole('dialog');
      expect(dialog).toHaveAttribute('data-side', 'right');
      expect(dialog).not.toHaveClass('top-full');
      expect(dialog.style.left).toBe('30px');
    });

    it('falls back to below when the right side would leave the viewport', async () => {
      const user = userEvent.setup();
      setWidths(300, 400);
      await user.click(setup({ side: 'right' }));
      expect(screen.getByRole('dialog')).toHaveAttribute('data-side', 'below');
    });
  });
});
