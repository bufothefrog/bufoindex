/**
 * The home page: the headline, one tile per calculator with the visitor's own
 * answer (the run stores on the saved profile; the worker runners fall back to
 * in-thread runs in jsdom), and the money-flow diagram with each box's value.
 */

import React from 'react';
import { act, cleanup, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import HomePage, { metadata } from '@/app/(site)/page';
import { useLeverageStore } from '@/lib/store/leverageStore';
import { usePaycheckStore } from '@/lib/store/paycheckStore';
import { usePortfolioRebalancingStore } from '@/lib/store/portfolioRebalancingStore';
import { useProfileStore } from '@/lib/store/profileStore';
import { useRetirementStore } from '@/lib/store/retirementStore';
import { clearBrowserState, resetProfileStore } from '@/test/utils/stores';

const STORES = [usePaycheckStore, usePortfolioRebalancingStore, useLeverageStore, useRetirementStore] as const;

/** Waits for the worker-backed runs (in-thread here) to land. */
async function settle() {
  await act(async () => {
    await Promise.all(STORES.map((store) => store.getState().flush()));
  });
}

/** Each tile as [question, answer, small line, href]. */
function tiles(): string[][] {
  return screen.getAllByRole('listitem').slice(0, 4).map((item) => {
    const link = within(item).getByRole('link');
    const [question, answers] = Array.from(link.children) as HTMLElement[];
    const [answer, detail] = Array.from(answers.children).map((el) => (el.textContent ?? '').replace(/ /g, ''));
    return [question.textContent ?? '', answer, detail, link.getAttribute('href') ?? ''];
  });
}

/** The diagram's box list (phones; read by screen readers on laptops). */
function boxes(): string[] {
  const list = screen.getByRole('figure').querySelector('ol');
  if (!list) throw new Error('no box list');
  return Array.from(list.querySelectorAll('li')).map((li) => li.textContent ?? '');
}

beforeEach(() => {
  clearBrowserState();
  resetProfileStore();
  STORES.forEach((store) => store.getState().reset());
});

afterEach(() => {
  cleanup();
});

describe('home page', () => {
  it('leads with the headline and nothing after it', async () => {
    render(<HomePage />);
    await settle();
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(/^Run the numbers$/);
    expect(metadata.title).toEqual({ absolute: 'BufoIndex' });
    expect(metadata.description).toMatch(/^Personal-finance calculators that show the math/);
  });

  it("shows the default profile's answers to a first-time visitor, in the diagram's order", async () => {
    render(<HomePage />);
    await settle();
    expect(tiles()).toEqual([
      ['Where should each paycheck go?', 'save $1,027', 'of each $2,550', '/tools/paycheck-allocator'],
      ['What should my deposit buy?', 'VXUS x5, BND x1', 'with the next $500', '/tools/portfolio-rebalancing-calculator'],
      ['Is a 2x fund worth it?', '202 of 500', 'markets end behind', '/tools/leverage-comparison'],
      // A new profile leaves Social Security out of the plan: 931 runs, not 1,000.
      ['Am I on track to retire?', '931 of 1,000', 'runs last to 90', '/tools/retirement-calculator'],
    ]);
    expect(boxes()).toEqual([
      'Paycheck$2,550 take-home',
      'Invest$1,540 a month',
      'Rebalance$25,000 in 2 accounts',
      'Leverage2x, 40 years',
      'Retirementretire at 65',
    ]);
  });

  it("says 'updating' on the worker-backed tiles until their runs land, never another profile's answer", async () => {
    render(<HomePage />);
    const [paycheck, portfolio, leverage, retirement] = tiles();
    expect(paycheck[1]).toBe('save $1,027');
    expect(portfolio[1]).toBe('VXUS x5, BND x1');
    expect(leverage.slice(1, 3)).toEqual(['', 'updating']);
    expect(retirement.slice(1, 3)).toEqual(['', 'updating']);
    expect(boxes()[1]).toBe('Invest');
    await settle();
    expect(tiles()[3][1]).toBe('931 of 1,000');
  });

  it('shows nothing in the tiles before the saved profile has loaded', () => {
    resetProfileStore({ hydrated: false });
    render(<HomePage />);
    expect(tiles().map(([, answer, detail]) => answer + detail)).toEqual(['', '', '', '']);
    expect(boxes()).toEqual(['Paycheck', 'Invest', 'Rebalance', 'Leverage', 'Retirement']);
  });

  it("follows a changed profile: the visitor's own take-home, deposit and ratio", async () => {
    resetProfileStore({
      profile: { income: { netPerPaycheck: 3000 }, strategy: { leverageRatio: 3 } },
    });
    // The example brokerage account's new cash.
    useProfileStore.getState().setValues([{ path: 'portfolio.newCash', value: [{ id: 'acc-brok', amount: 1000 }] }]);
    render(<HomePage />);
    await settle();
    const [paycheck, portfolio, leverage] = tiles();
    expect(paycheck[2]).toBe('of each $3,000');
    expect(portfolio[2]).toBe('with the next $1,000');
    expect(leverage[0]).toBe('Is a 3x fund worth it?');
    expect(boxes()[0]).toBe('Paycheck$3,000 take-home');
    expect(boxes()[3]).toBe('Leverage3x, 40 years');
  });

  it("shows '--' on a calculator that cannot run on the saved answers", async () => {
    resetProfileStore({ profile: { person: { age: 70 } } });
    render(<HomePage />);
    await settle();
    expect(tiles()[3].slice(1, 3)).toEqual(['--', 'needs your answers']);
    expect(boxes()[4]).toBe('Retirement');
  });

  it('describes the drawing and hides its wires from screen readers', async () => {
    const { container } = render(<HomePage />);
    await settle();
    expect(
      screen.getByText('Paycheck flows to Invest. Invest feeds Rebalance and Leverage, and both feed Retirement.')
    ).toBeInTheDocument();
    const svg = container.querySelector('figure svg');
    expect(svg).toHaveAttribute('role', 'list');
    svg?.querySelectorAll('path').forEach((path) => expect(path.closest('[aria-hidden="true"]')).not.toBeNull());
  });

  it("links each calculator's box in the diagram to its calculator; Invest stays plain", async () => {
    render(<HomePage />);
    await settle();
    const figure = screen.getByRole('figure');
    const hrefs = (name: RegExp) =>
      within(figure)
        .getAllByRole('link', { name })
        .map((link) => link.getAttribute('href'));
    expect(hrefs(/^Paycheck/)).toEqual(['/tools/paycheck-allocator', '/tools/paycheck-allocator']);
    expect(hrefs(/^Rebalance/)).toEqual(['/tools/portfolio-rebalancing-calculator', '/tools/portfolio-rebalancing-calculator']);
    expect(hrefs(/^Leverage/)).toEqual(['/tools/leverage-comparison', '/tools/leverage-comparison']);
    expect(hrefs(/^Retirement/)).toEqual(['/tools/retirement-calculator', '/tools/retirement-calculator']);
    expect(within(figure).queryByRole('link', { name: /^Invest/ })).not.toBeInTheDocument();
    expect(within(figure).getByRole('link', { name: 'Paycheck, $2,550 take-home' })).toBeInTheDocument();
  });

  it('has no source code link, one heading and no button', async () => {
    render(<HomePage />);
    await settle();
    expect(screen.queryByRole('link', { name: /source/i })).not.toBeInTheDocument();
    // The Priorities tile, four tiles, and four boxes in each of the diagram's two drawings (wide and stacked).
    expect(screen.getAllByRole('link')).toHaveLength(13);
    expect(screen.queryAllByRole('heading')).toHaveLength(1);
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });
});

describe('home page, the Priorities tile', () => {
  it('comes first and links to Priorities with the first lever for the saved profile', async () => {
    render(<HomePage />);
    const tile = await screen.findByRole('link', { name: /^What should I work on first\?/ });
    expect(tile).toHaveAttribute('href', '/tools/priorities');
    expect(screen.getAllByRole('link')[0]).toBe(tile);
    await waitFor(() => expect(tile.textContent).toMatch(/Get the full match|Pay off the|Build the emergency fund|Save more|Change the plan|The basics are done/), { timeout: 10_000 });
  }, 15_000);
});
