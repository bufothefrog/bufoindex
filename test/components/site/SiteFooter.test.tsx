import React from 'react';
import { afterEach, describe, expect, it } from 'vitest';
import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import SiteFooter from '@/components/site/SiteFooter';
import { usePreferencesStore } from '@/lib/store/preferencesStore';

afterEach(() => {
  act(() => usePreferencesStore.getState().setMotion(true));
  document.documentElement.removeAttribute('data-motion');
});

describe('SiteFooter', () => {
  it('says it is not advice and links to no code', () => {
    render(<SiteFooter />);
    expect(screen.getByRole('contentinfo')).toHaveTextContent('Not tax or investment advice.');
    expect(screen.queryByRole('link')).not.toBeInTheDocument();
    // Away from Home the only control is the motion button.
    expect(screen.getAllByRole('button')).toHaveLength(1);
  });

  it('pauses and plays the wires: aria-pressed, the label, the root attribute and the stored choice', async () => {
    const user = userEvent.setup();
    render(<SiteFooter />);
    const button = screen.getByRole('button', { name: 'Pause motion' });
    expect(button).toHaveAttribute('aria-pressed', 'false');
    expect(document.documentElement).not.toHaveAttribute('data-motion');

    await user.click(button);
    expect(screen.getByRole('button', { name: 'Play motion' })).toHaveAttribute('aria-pressed', 'true');
    expect(document.documentElement).toHaveAttribute('data-motion', 'paused');
    expect(usePreferencesStore.getState().motion).toBe(false);

    await user.click(screen.getByRole('button', { name: 'Play motion' }));
    expect(screen.getByRole('button', { name: 'Pause motion' })).toHaveAttribute('aria-pressed', 'false');
    expect(document.documentElement).not.toHaveAttribute('data-motion');
  });

  it('shows a stored pause once the store has hydrated', () => {
    act(() => usePreferencesStore.getState().setMotion(false));
    render(<SiteFooter />);
    expect(screen.getByRole('button', { name: 'Play motion' })).toBeInTheDocument();
    expect(document.documentElement).toHaveAttribute('data-motion', 'paused');
  });
});
