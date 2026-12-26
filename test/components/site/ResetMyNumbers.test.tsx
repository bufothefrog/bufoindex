/**
 * "Reset my numbers" in the footer: on Home only, once the saved profile
 * differs from the default; it asks in place before erasing.
 */

import React from 'react';
import { act, cleanup, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import HomePage from '@/app/(site)/page';
import SiteFooter from '@/components/site/SiteFooter';
import { useLeverageStore } from '@/lib/store/leverageStore';
import { usePaycheckStore } from '@/lib/store/paycheckStore';
import { usePortfolioRebalancingStore } from '@/lib/store/portfolioRebalancingStore';
import { useRetirementStore } from '@/lib/store/retirementStore';
import { isDefaultProfile } from '@/lib/profile/defaults';
import { useProfileStore } from '@/lib/store/profileStore';
import { clearBrowserState, resetProfileStore } from '@/test/utils/stores';

const pathname = vi.hoisted(() => ({ current: '/' }));

vi.mock('next/navigation', () => ({
  usePathname: () => pathname.current,
}));

function renderFooter() {
  return render(
    <>
      <main id="main-content" tabIndex={-1}>
        Home
      </main>
      <SiteFooter />
    </>
  );
}

const resetButton = () => screen.queryByRole('button', { name: 'Reset my numbers' });

beforeEach(() => {
  pathname.current = '/';
  clearBrowserState();
  resetProfileStore({ profile: { income: { netPerPaycheck: 3000 } } });
});

afterEach(() => {
  cleanup();
});

describe('Reset my numbers', () => {
  it('is not there for the default profile', () => {
    resetProfileStore();
    renderFooter();
    expect(resetButton()).not.toBeInTheDocument();
  });

  it('is not there before the saved profile has loaded', () => {
    useProfileStore.setState({ hasHydrated: false });
    renderFooter();
    expect(resetButton()).not.toBeInTheDocument();
  });

  it('is on Home only', () => {
    pathname.current = '/tools/paycheck-allocator';
    renderFooter();
    expect(resetButton()).not.toBeInTheDocument();
  });

  it('asks in place, with focus on Keep, and Keep puts the link back focused', async () => {
    const user = userEvent.setup();
    renderFooter();
    await user.click(resetButton()!);
    const ask = screen.getByRole('group', { name: 'Erase saved answers?' });
    expect(within(ask).getAllByRole('button').map((b) => b.textContent)).toEqual(['Erase', 'Keep']);
    expect(within(ask).getByRole('button', { name: 'Keep' })).toHaveFocus();
    expect(resetButton()).not.toBeInTheDocument();
    await user.click(within(ask).getByRole('button', { name: 'Keep' }));
    expect(screen.queryByRole('group')).not.toBeInTheDocument();
    expect(resetButton()).toHaveFocus();
    expect(isDefaultProfile(useProfileStore.getState().profile)).toBe(false);
  });

  it('Escape keeps the answers', async () => {
    const user = userEvent.setup();
    renderFooter();
    await user.click(resetButton()!);
    await user.keyboard('{Escape}');
    expect(resetButton()).toHaveFocus();
    expect(useProfileStore.getState().profile.income.netPerPaycheck).toBe(3000);
  });

  it('Erase restores the default profile, removes the link and moves focus to the page', async () => {
    const user = userEvent.setup();
    renderFooter();
    await user.click(resetButton()!);
    await user.click(screen.getByRole('button', { name: 'Erase' }));
    expect(isDefaultProfile(useProfileStore.getState().profile)).toBe(true);
    expect(resetButton()).not.toBeInTheDocument();
    expect(screen.queryByRole('group')).not.toBeInTheDocument();
    expect(screen.getByRole('main')).toHaveFocus();
    expect(screen.getByRole('status')).toHaveTextContent('Saved answers erased.');
  });

  it('comes back once an answer is saved again', () => {
    resetProfileStore();
    renderFooter();
    expect(resetButton()).not.toBeInTheDocument();
    act(() => useProfileStore.getState().setValues([{ path: 'person.age', value: 40 }]));
    expect(resetButton()).toBeInTheDocument();
  });

  it('after Erase, the tiles show the default results', async () => {
    const user = userEvent.setup();
    const stores = [usePaycheckStore, usePortfolioRebalancingStore, useLeverageStore, useRetirementStore] as const;
    const settle = () => act(async () => {
      await Promise.all(stores.map((store) => store.getState().flush()));
    });
    render(
      <>
        <main id="main-content" tabIndex={-1}>
          <HomePage />
        </main>
        <SiteFooter />
      </>
    );
    await settle();
    const paycheck = () => within(screen.getByRole('link', { name: /^Where should each paycheck go/ })).getByText(/^of each/);
    expect(paycheck()).toHaveTextContent('of each $3,000');
    await user.click(resetButton()!);
    await user.click(screen.getByRole('button', { name: 'Erase' }));
    await settle();
    expect(paycheck()).toHaveTextContent('of each $2,550');
    // The default plan, without Social Security.
    expect(screen.getByText('931 of 1,000')).toBeInTheDocument();
  });
});
