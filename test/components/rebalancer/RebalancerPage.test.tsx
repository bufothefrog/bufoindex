/**
 * The rebuilt rebalancer page (app/(site)/tools/portfolio-rebalancing-calculator):
 * seven steps read from the shared profile, the run store's result and its
 * trace. Seeded with the approved artboard's example, it shows the
 * artboard's figures; the peeks and the Show math panels print the trace's
 * lines; the setting chips, presets, sliders and new cash write through to
 * the profile and re-run; invalid targets replace steps 4 to 7 with one line.
 */

import React from 'react';
import { renderToString } from 'react-dom/server';
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import RebalancerPage, { metadata } from '@/app/(site)/tools/portfolio-rebalancing-calculator/page';
import { NO_REBALANCED_ACCOUNT_MESSAGE } from '@/lib/calculators/portfolio/definition';
import type { Write } from '@/lib/fields/types';
import { getDefaultFinancialProfile } from '@/lib/profile/defaults';
import { usePortfolioRebalancingStore } from '@/lib/store/portfolioRebalancingStore';
import { usePreferencesStore } from '@/lib/store/preferencesStore';
import { PROFILE_STORAGE_KEY, useProfileStore } from '@/lib/store/profileStore';
import { EXAMPLE_BROKERAGE_ID, EXAMPLE_ROTH_ID, rebalancerExampleWrites } from '@/test/factories/rebalancer-example';
import { clearBrowserState, resetProfileStore } from '@/test/utils/stores';

const store = usePortfolioRebalancingStore;
const profile = () => useProfileStore.getState().profile;
const step = (title: string) => screen.getByRole('listitem', { name: new RegExp(title) });
const queryStep = (title: string) => screen.queryByRole('listitem', { name: new RegExp(title) });
/** An element's text without its closed peeks (their lines are in the DOM, hidden), their "i" buttons and the screen-reader copy of a rolling figure. */
function visibleText(element: HTMLElement): string {
  const copy = element.cloneNode(true) as HTMLElement;
  copy.querySelectorAll('[role="dialog"][hidden], button[aria-label^="Show the math"], .sr-only').forEach((node) => node.remove());
  return copy.textContent ?? '';
}

/** The example, with the account list marked answered as the store does for any accepted write. */
function seed(extra: Write[] = []) {
  useProfileStore.getState().setValues([...rebalancerExampleWrites(), ...extra]);
}

let consoleError: ReturnType<typeof vi.spyOn>;

beforeEach(() => {
  clearBrowserState();
  resetProfileStore();
  store.getState().reset();
  usePreferencesStore.getState().setShowMath(false);
  consoleError = vi.spyOn(console, 'error').mockImplementation(() => {});
});

afterEach(() => {
  cleanup();
  consoleError.mockRestore();
  vi.restoreAllMocks();
});

describe('page shell', () => {
  it("sets the portfolio color on its root, so the highlight inside is that calculator's", () => {
    resetProfileStore({ hydrated: false });
    const html = renderToString(<RebalancerPage />);
    expect(html.startsWith('<div data-calculator="portfolio" class="contents">')).toBe(true);
  });

  it('takes its title and description from the registry', () => {
    expect(metadata).toEqual({
      title: 'Portfolio Rebalancer',
      description:
        'Compute the trades needed to bring a multi-account portfolio back to its target allocation, with custom asset classes and account-placement guidance.',
    });
  });

  it('renders steps 1 to 3 from the default profile on the server, with no results', () => {
    resetProfileStore({ hydrated: false });
    const html = renderToString(<RebalancerPage />);
    expect(html).toContain('What should my $500 buy?');
    expect(html).toContain('Target mix');
    expect(html).toContain('New cash');
    expect(html).toContain('Loading results');
    expect(html).not.toContain('Do this');
  });

  it('shows no results before hydration, then the rebalance of the profile', () => {
    resetProfileStore({ hydrated: false });
    render(<RebalancerPage />);
    expect(queryStep('Do this')).not.toBeInTheDocument();
    expect(store.getState().results).toBeNull();
    act(() => useProfileStore.setState({ hasHydrated: true }));
    // The default profile: the brokerage holds 20 x $375 + 15 x $85 = $8,775 and takes $500.
    expect(store.getState().results?.totalValueBefore).toBe(8775);
    expect(step('Do this')).toBeInTheDocument();
    expect(consoleError).not.toHaveBeenCalled();
  });

  it('ignores an old share-link hash and shows the profile', () => {
    window.history.replaceState(null, '', '/tools/portfolio-rebalancing-calculator#eyJ2IjozfQ');
    render(<RebalancerPage />);
    expect(window.location.hash).toBe('');
    expect(store.getState().results?.totalDeposit).toBe(500);
  });
});

describe('the artboard example', () => {
  beforeEach(() => seed());

  it('titles the page with the total new cash and shows the three settings', () => {
    render(<RebalancerPage />);
    expect(screen.getByRole('heading', { level: 1, name: 'What should my $1,500 buy?' })).toBeInTheDocument();
    const settings = screen.getByRole('group', { name: 'Settings' });
    expect(within(settings).getAllByRole('button').map((b) => [b.textContent, b.getAttribute('aria-pressed')])).toEqual([
      // Whole / fractional switches between two values, so it carries no pressed state; a description says what a tap does.
      ['Whole shares', null],
      ['Taxable selling off', 'false'],
      ['Placement advice on', 'true'],
    ]);
    expect(within(settings).getByRole('button', { name: 'Whole shares' })).toHaveAccessibleDescription('Switches to fractional shares');
    expect(screen.getByRole('switch', { name: 'Show math' })).toHaveAttribute('aria-checked', 'false');
  });

  it('shows the seven steps with the artboard figures', () => {
    render(<RebalancerPage />);
    const steps = within(screen.getByRole('list', { name: 'Rebalancing steps' }))
      .getAllByRole('heading', { level: 3 })
      .map((h) => h.textContent);
    expect(steps).toEqual([
      '1Target mix',
      '2Holdings',
      '3New cash',
      '4Shortfall by class',
      '5Do this',
      '6After',
      '7Where to hold what',
    ]);

    const mix = step('Target mix');
    expect(within(mix).getByRole('button', { name: 'Custom' })).toHaveAttribute('aria-pressed', 'true');
    expect(within(mix).getByText('100%')).toBeInTheDocument();
    expect(within(mix).getAllByRole('slider').map((s) => [s.getAttribute('aria-label'), s.getAttribute('aria-valuenow')])).toEqual([
      ['US stocks', '55'],
      ['Intl stocks', '20'],
      ['Bonds', '20'],
      ['REITs', '5'],
    ]);

    const roth = within(step('Holdings')).getByRole('region', { name: 'Roth IRA holdings' });
    expect(roth).toHaveTextContent('Roth IRAtax-free');
    expect(roth).toHaveTextContent('VTI12 x $375 = $4,500');
    expect(roth).toHaveTextContent('VXUS10 x $85 = $850');
    expect(roth).toHaveTextContent('BND0 x $70 = $0');
    const brokerage = within(step('Holdings')).getByRole('region', { name: 'Brokerage holdings' });
    expect(brokerage).toHaveTextContent('Brokeragetaxable');
    expect(brokerage).toHaveTextContent('VTI20 x $375 = $7,500');
    expect(brokerage).toHaveTextContent('VNQ5 x $90 = $450');

    expect(screen.getByText('$13,300')).toBeInTheDocument();
    expect(within(step('New cash')).getByRole('textbox', { name: 'Roth IRA' })).toHaveValue('$500');
    expect(within(step('New cash')).getByRole('textbox', { name: 'Brokerage' })).toHaveValue('$1,000');
    expect(screen.getByText('$13,300 + $1,500 = $14,800')).toBeInTheDocument();

    const shortfall = step('Shortfall by class');
    expect(within(shortfall).getByText('over $3,860', { selector: '.text-warning' })).toHaveClass('text-warning');
    expect(visibleText(shortfall)).toBe(
      '4Shortfall by classUSover $3,860Intlshort $2,110Bondsshort $2,960REITsshort $290'
    );

    const plan = step('Do this');
    expect(plan).toHaveAttribute('data-variant', 'result');
    const rothTrades = within(plan).getByRole('region', { name: 'Roth IRA trades' });
    expect(within(rothTrades).getAllByRole('listitem').map(visibleText)).toEqual([
      'sellVTI x10+$3,750',
      'buyVXUS x13$1,105',
      'buyBND x42$2,940',
      'buyVNQ x2$180',
    ]);
    expect(rothTrades).toHaveTextContent('$25 left');
    const brokerageTrades = within(plan).getByRole('region', { name: 'Brokerage trades' });
    expect(within(brokerageTrades).getAllByRole('listitem').map(visibleText)).toEqual(['buyVXUS x11$935']);
    expect(brokerageTrades).toHaveTextContent('$65 left');
    expect(plan).not.toHaveTextContent('of sales in taxable');

    expect(screen.getByText('$14,710 invested, $90 cash')).toBeInTheDocument();
    const after = step('After');
    expect(after).toHaveTextContent('off target 70.5% -> 2.2%');
    expect(within(after).getAllByRole('img').map((img) => img.getAttribute('aria-label'))).toEqual([
      'US 56.1% after, target 55%',
      'Intl 19.6% after, target 20%',
      'Bonds 20.0% after, target 20%',
      'REITs 4.3% after, target 5%',
    ]);
  });

  it('opens a peek per row with the trace lines', async () => {
    const user = userEvent.setup();
    render(<RebalancerPage />);
    await user.click(screen.getByRole('button', { name: 'Show the math for Sell VTI x10' }));
    const sell = screen.getByRole('dialog', { name: 'Show the math for Sell VTI x10' });
    expect(sell).toHaveTextContent('US over $3,860');
    expect(sell).toHaveTextContent('floor( 3,860 / 375 ) = 10');
    expect(sell).toHaveTextContent('10 x $375 = $3,750 freed');
    expect(sell).toHaveTextContent('Roth IRA: no tax on a sale');

    await user.click(screen.getByRole('button', { name: 'Show the math for Buy VXUS x11' }));
    const buy = screen.getByRole('dialog', { name: 'Show the math for Buy VXUS x11' });
    expect(buy).toHaveTextContent('floor( min(1,000, 2,110) / 85 ) = 11');
    expect(buy).toHaveTextContent('new VXUS position in Brokerage');
    expect(buy).toHaveTextContent('cash left $65');

    await user.click(screen.getByRole('button', { name: 'Show the math for US' }));
    const us = screen.getByRole('dialog', { name: 'Show the math for US' });
    expect(us).toHaveTextContent('55% x $14,800 = $8,140');
    expect(us).toHaveTextContent('$8,140 - $12,000 held = over $3,860');

    await user.click(screen.getByRole('button', { name: 'Show the math for US after' }));
    expect(screen.getByRole('dialog', { name: 'Show the math for US after' })).toHaveTextContent('$8,250 / $14,710 = 56.1%');
  });

  it('with Show math on, shows every step its math and no peeks, and remembers the choice', async () => {
    const user = userEvent.setup();
    render(<RebalancerPage />);
    expect(screen.queryAllByTestId('math-panel')).toHaveLength(0);
    await user.click(screen.getByRole('switch', { name: 'Show math' }));
    expect(usePreferencesStore.getState().showMath).toBe(true);

    expect(screen.queryAllByRole('button', { name: /^Show the math/ })).toHaveLength(0);
    const panel = (title: string) => within(step(title)).getByTestId('math-panel');
    expect(panel('Target mix')).toHaveTextContent('55% + 20% + 20% + 5% = 100%');
    expect(panel('Holdings')).toHaveTextContent('$4,500 + $850 + $7,500 + $450 = $13,300');
    expect(panel('New cash')).toHaveTextContent('$500 + $1,000 = $1,500');
    expect(panel('Shortfall by class')).toHaveTextContent('US: 55% x $14,800 = $8,140');
    expect(panel('Shortfall by class')).toHaveTextContent('REITs: 5% x $14,800 = $740');
    expect(panel('Do this')).toHaveTextContent('1 Roth IRA sell VTI');
    expect(panel('Do this')).toHaveTextContent('floor( min(1,000, 2,110) / 85 ) = 11');
    expect(panel('After')).toHaveTextContent('US: $8,250 / $14,710 = 56.1%');
    expect(panel('After')).toHaveTextContent('off target = sum of |share - target| = 70.5% -> 2.2%');
    expect(within(step('Where to hold what')).queryByTestId('math-panel')).not.toBeInTheDocument();

    await user.click(screen.getByRole('switch', { name: 'Show math' }));
    expect(usePreferencesStore.getState().showMath).toBe(false);
    expect(screen.queryAllByTestId('math-panel')).toHaveLength(0);
  });

  it('keeps the placement advice closed until opened', async () => {
    const user = userEvent.setup();
    render(<RebalancerPage />);
    const placement = step('Where to hold what');
    const toggle = within(placement).getByRole('button', { name: 'Open' });
    expect(toggle).toHaveAttribute('aria-expanded', 'false');
    expect(within(placement).getByText('VTI in Brokerage').closest('[hidden]')).not.toBeNull();
    await user.click(toggle);
    expect(within(placement).getByRole('button', { name: 'Close' })).toHaveAttribute('aria-expanded', 'true');
    // VXUS outside taxable, VTI in the taxable brokerage, BND and VNQ outside a tax-deferred account.
    expect(within(placement).getAllByRole('listitem').map((li) => li.querySelector('div')?.textContent)).toEqual([
      'VXUS in Roth IRAconsider taxable',
      'BND in Roth IRAconsider tax-deferred',
      'VTI in Brokerageconsider tax-free',
      'VNQ in Brokerageconsider tax-deferred',
    ]);
  });

  it('copies the plan as plain text', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText } });
    render(<RebalancerPage />);
    await act(async () => {
      fireEvent.click(within(step('Do this')).getByRole('button', { name: 'Copy' }));
    });
    expect(writeText).toHaveBeenCalledWith(expect.stringMatching(/^Roth IRA \(tax-free\)\nSELL VTI x10  \+\$3,750\n/));
    expect(within(step('Do this')).getByRole('button', { name: 'Copied' })).toBeInTheDocument();
  });

  it('says so when copying fails', async () => {
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: { writeText: vi.fn().mockRejectedValue(new Error('denied')) },
    });
    render(<RebalancerPage />);
    await act(async () => {
      fireEvent.click(within(step('Do this')).getByRole('button', { name: 'Copy' }));
    });
    expect(within(step('Do this')).getByRole('button', { name: 'Copy failed' })).toBeInTheDocument();
  });
});

describe('settings, targets and new cash', () => {
  beforeEach(() => seed());

  it('toggles whole and fractional shares and re-runs', async () => {
    const user = userEvent.setup();
    render(<RebalancerPage />);
    await user.click(screen.getByRole('button', { name: 'Whole shares' }));
    expect(profile().assumptions.portfolio.mode).toBe('fractional');
    expect(screen.getByRole('button', { name: 'Fractional shares' })).toHaveAccessibleDescription('Switches to whole shares');
    expect(store.getState().results?.mode).toBe('fractional');
    expect(visibleText(within(step('Do this')).getAllByRole('listitem')[0])).toBe('sellVTI x10.2933+$3,859.99');
    await user.click(screen.getByRole('button', { name: 'Show the math for Sell VTI x10.2933' }));
    expect(screen.getByRole('dialog')).toHaveTextContent('3,860 / 375 rounded down to 4 places = 10.2933');
  });

  it('toggles taxable selling and shows a taxable sale on one line', async () => {
    const user = userEvent.setup();
    // Every VTI share in the brokerage, so only a taxable sale can trim US.
    seed([
      {
        path: 'portfolio.holdings',
        value: [
          { id: 'hld-roth-vxus', accountId: EXAMPLE_ROTH_ID, securityId: 'sec-vxus', shares: 10 },
          { id: 'hld-roth-bnd', accountId: EXAMPLE_ROTH_ID, securityId: 'sec-bnd', shares: 0 },
          { id: 'hld-brok-vti', accountId: EXAMPLE_BROKERAGE_ID, securityId: 'sec-vti', shares: 32 },
          { id: 'hld-brok-vnq', accountId: EXAMPLE_BROKERAGE_ID, securityId: 'sec-vnq', shares: 5 },
        ],
      },
    ]);
    render(<RebalancerPage />);
    expect(step('Do this')).not.toHaveTextContent('sell');
    await user.click(screen.getByRole('button', { name: 'Taxable selling off' }));
    expect(profile().assumptions.portfolio.allowTaxableSelling).toBe(true);
    expect(screen.getByRole('button', { name: 'Taxable selling on' })).toHaveAttribute('aria-pressed', 'true');
    // US over $3,860 as before: floor(3,860 / 375) = 10 shares sold in the brokerage.
    expect(visibleText(within(within(step('Do this')).getByRole('region', { name: 'Brokerage trades' })).getAllByRole('listitem')[0])).toBe(
      'sellVTI x10+$3,750'
    );
    expect(step('Do this')).toHaveTextContent('$3,750 of sales in taxable');
    await user.click(screen.getByRole('button', { name: 'Show the math for Sell VTI x10' }));
    expect(screen.getByRole('dialog')).toHaveTextContent('Brokerage: taxable sale');
  });

  it('turns the placement advice step off and on', async () => {
    const user = userEvent.setup();
    render(<RebalancerPage />);
    await user.click(screen.getByRole('button', { name: 'Placement advice on' }));
    expect(profile().assumptions.portfolio.showPlacementAdvice).toBe(false);
    expect(queryStep('Where to hold what')).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Placement advice off' }));
    expect(step('Where to hold what')).toBeInTheDocument();
  });

  it('applies a preset and re-runs on its targets', async () => {
    const user = userEvent.setup();
    render(<RebalancerPage />);
    await user.click(screen.getByRole('button', { name: '60 / 40' }));
    expect(profile().investing.targetMix).toBe('60-40');
    expect(screen.getByRole('button', { name: '60 / 40' })).toHaveAttribute('aria-pressed', 'true');
    // 60 / 40 is 45 / 15 / 40 with cash at 0; REITs stay on screen at 0% because VNQ is held.
    expect(within(step('Target mix')).getAllByRole('slider').map((s) => [s.getAttribute('aria-label'), s.getAttribute('aria-valuenow')])).toEqual([
      ['US stocks', '45'],
      ['Intl stocks', '15'],
      ['Bonds', '40'],
      ['REITs', '0'],
    ]);
    expect(store.getState().inputs?.classTargets.map((t) => t.target)).toEqual([0.45, 0.15, 0.4, 0]);
    expect(step('Shortfall by class')).toHaveTextContent('REITsno target');
  });

  it('replaces steps 4 to 7 with one line while the targets miss 100%, then comes back', () => {
    render(<RebalancerPage />);
    const us = within(step('Target mix')).getByRole('textbox', { name: 'US stocks' });
    fireEvent.change(us, { target: { value: '90' } });
    fireEvent.keyDown(us, { key: 'Enter' });

    expect(profile().portfolio.classTargets[0].target).toBeCloseTo(0.9, 10);
    expect(within(step('Target mix')).getByRole('alert')).toHaveTextContent(
      'Target allocations must sum to 100% (currently 135.00%).'
    );
    expect(screen.getByRole('status')).toHaveTextContent('Set the targets to total 100% to see the trades.');
    for (const title of ['Shortfall by class', 'Do this', 'After', 'Where to hold what']) {
      expect(queryStep(title)).not.toBeInTheDocument();
    }
    expect(screen.queryByText('$13,300')).not.toBeInTheDocument();

    fireEvent.change(us, { target: { value: '55' } });
    fireEvent.keyDown(us, { key: 'Enter' });
    expect(step('Do this')).toBeInTheDocument();
    expect(within(step('Target mix')).queryByRole('alert')).not.toBeInTheDocument();
  });

  it('moving a slider on a preset switches to Custom from the preset', () => {
    useProfileStore.getState().setValues([{ path: 'investing.targetMix', value: '80-20' }]);
    render(<RebalancerPage />);
    const bonds = within(step('Target mix')).getByRole('textbox', { name: 'Bonds' });
    fireEvent.change(bonds, { target: { value: '15' } });
    fireEvent.keyDown(bonds, { key: 'Enter' });
    expect(profile().investing.targetMix).toBe('custom');
    expect(screen.getByRole('button', { name: 'Custom' })).toHaveAttribute('aria-pressed', 'true');
    expect(profile().portfolio.classTargets.filter((t) => t.accountId === null).map((t) => [t.assetClass, t.target])).toEqual([
      ['us-stock', 0.6],
      ['intl-stock', 0.2],
      ['bonds', 0.15],
      ['cash', 0],
      // The example's own REITs row stays, at 0%, as on every switch from a preset to Custom.
      ['reits', 0],
    ]);
  });

  it('writes a typed new cash amount to the profile and re-titles the page', () => {
    render(<RebalancerPage />);
    const brokerage = within(step('New cash')).getByRole('textbox', { name: 'Brokerage' });
    fireEvent.change(brokerage, { target: { value: '5000' } });
    fireEvent.keyDown(brokerage, { key: 'Enter' });
    expect(profile().portfolio.newCash).toEqual([
      { id: EXAMPLE_ROTH_ID, amount: 500 },
      { id: EXAMPLE_BROKERAGE_ID, amount: 5000 },
    ]);
    expect(store.getState().results?.totalDeposit).toBe(5500);
    expect(screen.getByRole('heading', { level: 1, name: 'What should my $5,500 buy?' })).toBeInTheDocument();
  });
});

describe('edge states', () => {
  it('says what to fix while no account is rebalanced, titled without an amount', () => {
    useProfileStore.getState().setValues([
      { path: 'portfolio.accounts', value: [{ id: 'acc-1', kind: '401k', name: '', balance: 20000, holdsEmergencyFund: false }] },
      { path: 'portfolio.holdings', value: [] },
      { path: 'portfolio.securities', value: [] },
    ]);
    render(<RebalancerPage />);
    expect(screen.getByRole('heading', { level: 1, name: 'What should I trade?' })).toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent(NO_REBALANCED_ACCOUNT_MESSAGE);
    expect(step('Holdings')).toHaveTextContent('No holdings.');
    expect(step('New cash')).toHaveTextContent('No account can take new cash.');
    expect(queryStep('Do this')).not.toBeInTheDocument();
  });

  it('says there is nothing to trade when the plan is empty', () => {
    seed([
      { path: 'portfolio.newCash', value: [{ id: EXAMPLE_ROTH_ID, amount: 0 }, { id: EXAMPLE_BROKERAGE_ID, amount: 0 }] },
      { path: 'investing.targetMix', value: '100-0' },
      {
        path: 'portfolio.holdings',
        value: [{ id: 'hld-brok-vti', accountId: EXAMPLE_BROKERAGE_ID, securityId: 'sec-vti', shares: 3 }],
      },
    ]);
    render(<RebalancerPage />);
    expect(screen.getByRole('heading', { level: 1, name: 'What should I trade?' })).toBeInTheDocument();
    expect(step('Do this')).toHaveTextContent('Nothing to trade.');
  });

  it('keeps a non-Latin-1 account name through a remount and a reload, read back from the saved profile', async () => {
    const name = 'Épargne 退休 \u{1F4B0}';
    seed([
      {
        path: 'portfolio.accounts',
        value: [
          { id: EXAMPLE_ROTH_ID, kind: 'roth-ira', name, balance: 0, holdsEmergencyFund: false },
          { id: EXAMPLE_BROKERAGE_ID, kind: 'brokerage', name: 'Brokerage', balance: 0, holdsEmergencyFund: false },
        ],
      },
    ]);
    const { unmount } = render(<RebalancerPage />);
    expect(within(step('Holdings')).getByRole('region', { name: `${name} holdings` })).toBeInTheDocument();
    unmount();

    const saved = window.localStorage.getItem(PROFILE_STORAGE_KEY);
    useProfileStore.setState({ profile: getDefaultFinancialProfile(), hasHydrated: false });
    store.getState().reset();
    window.localStorage.setItem(PROFILE_STORAGE_KEY, saved!);
    await act(() => useProfileStore.persist.rehydrate());

    render(<RebalancerPage />);
    expect(within(step('Do this')).getByRole('region', { name: `${name} trades` })).toBeInTheDocument();
    expect(store.getState().inputs?.accounts[0].name).toBe(name);
  });
});
