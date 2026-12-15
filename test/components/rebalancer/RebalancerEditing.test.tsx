/**
 * Editing on the rebuilt rebalancer page: step 2's holdings and accounts in
 * place (Edit / Done), step 1's "+ Add class" row with its Remove buttons,
 * step 3's way back to Auto, and step 5's math grouped per trade. Every
 * edit writes through to the shared profile with the existing reducers and
 * account writers; the asserted lists are the profile's own.
 */

import React from 'react';
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import RebalancerPage from '@/app/(site)/tools/portfolio-rebalancing-calculator/page';
import { NO_REBALANCED_ACCOUNT_MESSAGE } from '@/lib/calculators/portfolio/definition';
import type { Write } from '@/lib/fields/types';
import { loadLegacyProfile } from '@/test/factories/migrateV2';
import { MIGRATION_EXAMPLES } from '@/test/factories/profile-90ef4ed-v2';
import { usePortfolioRebalancingStore } from '@/lib/store/portfolioRebalancingStore';
import { useProfileStore } from '@/lib/store/profileStore';
import { EXAMPLE_BROKERAGE_ID, EXAMPLE_ROTH_ID, rebalancerExampleWrites } from '@/test/factories/rebalancer-example';
import { clearBrowserState, resetProfileStore } from '@/test/utils/stores';

const store = usePortfolioRebalancingStore;
const profile = () => useProfileStore.getState().profile;
const last = <T,>(list: readonly T[]): T | undefined => list[list.length - 1];
const step = (title: string) => screen.getByRole('listitem', { name: new RegExp(title) });
const region = (name: string) => within(step('Holdings')).getByRole('region', { name });

function seed(extra: Write[] = []) {
  useProfileStore.getState().setValues([...rebalancerExampleWrites(), ...extra]);
}

async function openEditor() {
  const user = userEvent.setup();
  render(<RebalancerPage />);
  await user.click(within(step('Holdings')).getByRole('button', { name: 'Edit' }));
  return user;
}

let consoleError: ReturnType<typeof vi.spyOn>;

beforeEach(() => {
  clearBrowserState();
  resetProfileStore();
  store.getState().reset();
  consoleError = vi.spyOn(console, 'error').mockImplementation(() => {});
});

afterEach(() => {
  cleanup();
  consoleError.mockRestore();
  vi.restoreAllMocks();
});

describe('step 2 read mode', () => {
  it('offers Edit and "+ Add holding or account", and both open the editor', async () => {
    seed();
    const user = userEvent.setup();
    render(<RebalancerPage />);
    const holdings = step('Holdings');
    expect(within(holdings).getByRole('button', { name: 'Edit' })).toBeInTheDocument();
    await user.click(within(holdings).getByRole('button', { name: '+ Add holding or account' }));
    expect(within(holdings).getByRole('button', { name: 'Done' })).toBeInTheDocument();
    expect(within(holdings).getByRole('textbox', { name: 'Account name, Roth IRA' })).toHaveValue('Roth IRA');
    await user.click(within(holdings).getByRole('button', { name: 'Done' }));
    expect(within(holdings).queryByRole('textbox', { name: 'Account name, Roth IRA' })).not.toBeInTheDocument();
    expect(region('Roth IRA holdings')).toHaveTextContent('VTI12 x $375 = $4,500');
  });

  it('prints a blank ticker as a muted "No ticker"', () => {
    seed([
      {
        path: 'portfolio.securities',
        value: [
          { id: 'sec-vti', ticker: '', price: 375, assetClass: 'us-stock' },
          { id: 'sec-vxus', ticker: 'VXUS', price: 85, assetClass: 'intl-stock' },
          { id: 'sec-bnd', ticker: 'BND', price: 70, assetClass: 'bonds' },
          { id: 'sec-vnq', ticker: 'VNQ', price: 90, assetClass: 'reits' },
        ],
      },
    ]);
    render(<RebalancerPage />);
    const label = within(region('Roth IRA holdings')).getByText('No ticker');
    expect(label).toHaveClass('text-muted-foreground');
    expect(region('Roth IRA holdings')).not.toHaveTextContent('?');
  });

  it('offers a way to add the first account when there is none', async () => {
    useProfileStore.getState().setValues([
      { path: 'portfolio.accounts', value: [] },
      { path: 'portfolio.holdings', value: [] },
      { path: 'portfolio.securities', value: [] },
    ]);
    const user = userEvent.setup();
    render(<RebalancerPage />);
    expect(step('Holdings')).toHaveTextContent('No holdings.');
    await user.click(within(step('Holdings')).getByRole('button', { name: '+ Add holding or account' }));
    await user.selectOptions(within(step('Holdings')).getByRole('combobox', { name: 'New account kind' }), 'roth-ira');
    await user.click(within(step('Holdings')).getByRole('button', { name: '+ Add account' }));
    expect(profile().portfolio.accounts).toEqual([
      { id: 'acc-1', kind: 'roth-ira', name: '', balance: 0, holdsEmergencyFund: false },
    ]);
    expect(within(step('Holdings')).getByRole('textbox', { name: 'Account name, Roth IRA' })).toHaveValue('');
  });
});

describe('step 2 edit mode', () => {
  beforeEach(() => seed());

  it('turns each holding into fields on one row', async () => {
    await openEditor();
    const row = screen.getByTestId('holding-edit-hld-roth-vti');
    expect(within(row).getByRole('combobox', { name: 'Ticker, Roth IRA VTI' })).toHaveValue('VTI');
    expect(within(row).getByRole('textbox', { name: 'Shares, Roth IRA VTI' })).toHaveValue('12');
    expect(within(row).getByRole('textbox', { name: 'Price, Roth IRA VTI' })).toHaveValue('375');
    const cls = within(row).getByRole('combobox', { name: 'Asset class, Roth IRA VTI' });
    expect(cls).toHaveValue('us-stock');
    // The classes in use, in canonical order.
    expect(within(cls).getAllByRole('option').map((o) => o.textContent)).toEqual(['US stocks', 'Intl stocks', 'Bonds', 'REITs']);
    expect(within(row).getByRole('button', { name: 'Remove VTI' })).toBeInTheDocument();
  });

  it('writes edited shares, price and class to the profile and re-runs', async () => {
    const user = await openEditor();
    fireEvent.change(screen.getByRole('textbox', { name: 'Shares, Roth IRA VTI' }), { target: { value: '15' } });
    expect(profile().portfolio.holdings.find((h) => h.id === 'hld-roth-vti')?.shares).toBe(15);
    expect(store.getState().results?.totalValueBefore).toBe(13300 + 3 * 375);

    fireEvent.change(screen.getByRole('textbox', { name: 'Price, Brokerage VNQ' }), { target: { value: '100' } });
    expect(profile().portfolio.securities.find((s) => s.id === 'sec-vnq')?.price).toBe(100);

    await user.selectOptions(screen.getByRole('combobox', { name: 'Asset class, Brokerage VNQ' }), 'us-stock');
    expect(profile().portfolio.securities.find((s) => s.id === 'sec-vnq')?.assetClass).toBe('us-stock');
  });

  it('adds a holding with its own blank security, then links it to an existing ticker', async () => {
    const user = await openEditor();
    await user.click(within(region('Brokerage holdings')).getByRole('button', { name: 'Add holding to Brokerage' }));
    expect(last(profile().portfolio.holdings)).toEqual({ id: 'hld-6', accountId: EXAMPLE_BROKERAGE_ID, securityId: 'sec-5', shares: 0 });
    expect(last(profile().portfolio.securities)).toEqual({ id: 'sec-5', ticker: '', price: 0, assetClass: 'other' });

    const ticker = screen.getByRole('combobox', { name: 'Ticker, Brokerage holding 3' });
    fireEvent.focus(ticker);
    fireEvent.change(ticker, { target: { value: 'bnd' } });
    fireEvent.keyDown(ticker, { key: 'Enter' });
    expect(last(profile().portfolio.holdings)?.securityId).toBe('sec-bnd');
    // The blank security nothing holds any more is dropped.
    expect(profile().portfolio.securities.map((s) => s.id)).toEqual(['sec-vti', 'sec-vxus', 'sec-bnd', 'sec-vnq']);
  });

  it('renames a holding\'s own security when a new ticker is typed', async () => {
    await openEditor();
    const ticker = screen.getByRole('combobox', { name: 'Ticker, Brokerage VNQ' });
    fireEvent.focus(ticker);
    fireEvent.change(ticker, { target: { value: 'vgslx' } });
    fireEvent.keyDown(ticker, { key: 'Enter' });
    expect(profile().portfolio.securities.find((s) => s.id === 'sec-vnq')?.ticker).toBe('VGSLX');
  });

  it('removes a holding at once, dropping a security nothing else holds', async () => {
    const user = await openEditor();
    await user.click(within(region('Brokerage holdings')).getByRole('button', { name: 'Remove VNQ' }));
    expect(profile().portfolio.holdings.map((h) => h.id)).toEqual(['hld-roth-vti', 'hld-roth-vxus', 'hld-roth-bnd', 'hld-brok-vti']);
    expect(profile().portfolio.securities.map((s) => s.id)).toEqual(['sec-vti', 'sec-vxus', 'sec-bnd']);
  });

  it('removes an account with holdings only on a second tap; moving away resets it', async () => {
    const user = await openEditor();
    const remove = within(region('Brokerage holdings')).getByRole('button', { name: 'Remove Brokerage' });
    await user.click(remove);
    expect(remove).toHaveTextContent('Remove account?');
    expect(profile().portfolio.accounts).toHaveLength(2);

    await user.tab();
    expect(remove).toHaveTextContent('Remove');
    expect(remove).not.toHaveTextContent('?');

    await user.click(remove);
    await user.click(remove);
    expect(profile().portfolio.accounts.map((a) => a.id)).toEqual([EXAMPLE_ROTH_ID]);
    // Its holdings go, and VNQ, which only it held; VTI stays for the Roth.
    expect(profile().portfolio.holdings.map((h) => h.id)).toEqual(['hld-roth-vti', 'hld-roth-vxus', 'hld-roth-bnd']);
    expect(profile().portfolio.securities.map((s) => s.id)).toEqual(['sec-vti', 'sec-vxus', 'sec-bnd']);
    expect(profile().portfolio.newCash).toEqual([{ id: EXAMPLE_ROTH_ID, amount: 500 }]);
  });

  it('removes an account without holdings on the first tap', async () => {
    const user = await openEditor();
    await user.click(screen.getByRole('button', { name: '+ Add account' }));
    expect(profile().portfolio.accounts.map((a) => [a.id, a.kind])).toEqual([
      [EXAMPLE_ROTH_ID, 'roth-ira'],
      [EXAMPLE_BROKERAGE_ID, 'brokerage'],
      ['acc-3', 'brokerage'],
    ]);
    // Two brokerages: the unnamed one reads by its kind label.
    const added = region('Brokerage (taxable) holdings');
    expect(within(added).getByRole('textbox', { name: 'Balance, Brokerage (taxable)' })).toHaveValue('0');
    await user.click(within(added).getByRole('button', { name: 'Remove Brokerage (taxable)' }));
    expect(profile().portfolio.accounts.map((a) => a.id)).toEqual([EXAMPLE_ROTH_ID, EXAMPLE_BROKERAGE_ID]);
  });

  it('renames an account, changes its kind with the tag following, and ticks the emergency fund', async () => {
    const user = await openEditor();
    fireEvent.change(screen.getByRole('textbox', { name: 'Account name, Brokerage' }), { target: { value: 'Taxable' } });
    expect(profile().portfolio.accounts[1].name).toBe('Taxable');
    expect(region('Taxable holdings')).toHaveTextContent('taxable');

    const kind = screen.getByRole('combobox', { name: 'Account kind, Taxable' });
    // An account with holdings is never offered cash.
    expect(within(kind).queryByRole('option', { name: 'Cash or savings' })).not.toBeInTheDocument();
    await user.click(within(region('Taxable holdings')).getByRole('checkbox', { name: 'Emergency fund' }));
    expect(profile().portfolio.accounts[1].holdsEmergencyFund).toBe(true);
    // The emergency fund account is left out of the rebalance.
    expect(store.getState().inputs?.accounts.map((a) => a.id)).toEqual([EXAMPLE_ROTH_ID]);

    await user.selectOptions(kind, 'traditional-ira');
    expect(profile().portfolio.accounts[1]).toMatchObject({ kind: 'traditional-ira', holdsEmergencyFund: false });
    expect(region('Taxable holdings')).toHaveTextContent('tax-deferred');
    expect(within(region('Taxable holdings')).queryByRole('checkbox')).not.toBeInTheDocument();
  });

  it('names two unnamed brokerages 1 and 2 in every card', async () => {
    useProfileStore.getState().setValues([
      {
        path: 'portfolio.accounts',
        value: [
          { id: EXAMPLE_ROTH_ID, kind: 'brokerage', name: '', balance: 0, holdsEmergencyFund: false },
          { id: EXAMPLE_BROKERAGE_ID, kind: 'brokerage', name: '', balance: 0, holdsEmergencyFund: false },
        ],
      },
    ]);
    await openEditor();
    expect(region('Brokerage (taxable) 1 holdings')).toBeInTheDocument();
    expect(region('Brokerage (taxable) 2 holdings')).toBeInTheDocument();
    expect(within(step('New cash')).getByRole('textbox', { name: 'Brokerage (taxable) 1' })).toBeInTheDocument();
  });
});

describe('accounts that hold a typed balance', () => {
  it('edits a typed balance as one whole-list write; a typed balance is not rebalanced', async () => {
    useProfileStore.getState().setValues([
      {
        path: 'portfolio.accounts',
        value: [
          { id: 'acc-401k', kind: '401k', name: '', balance: 16225, holdsEmergencyFund: false },
          { id: 'acc-brok', kind: 'brokerage', name: '', balance: 0, holdsEmergencyFund: false },
        ],
      },
    ]);
    await openEditor();
    fireEvent.change(screen.getByRole('textbox', { name: 'Balance, 401(k) or similar' }), { target: { value: '30000' } });
    expect(profile().portfolio.accounts.map((a) => [a.id, a.balance])).toEqual([
      ['acc-401k', 30000],
      ['acc-brok', 0],
    ]);
    expect(profile().provided).toContain('portfolio.accounts');
    // The default brokerage: 20 x $375 + 15 x $85 = $8,775; the 401(k)'s typed balance is left out.
    expect(store.getState().results?.totalValueBefore).toBe(8775);
  });

  it('leads from typed IRA balances (example 4a) to a plan through "+ Add holding"', async () => {
    useProfileStore.setState({ profile: loadLegacyProfile(MIGRATION_EXAMPLES['4a']()) });
    const user = await openEditor();
    expect(screen.getByRole('status')).toHaveTextContent(NO_REBALANCED_ACCOUNT_MESSAGE);

    await user.click(within(region('Traditional IRA holdings')).getByRole('button', { name: 'Add holding to Traditional IRA' }));
    const ticker = within(region('Traditional IRA holdings')).getByRole('combobox', { name: 'Ticker, Traditional IRA holding 1' });
    // VTI is a known security in this profile, so linking to it brings its price.
    await user.type(ticker, 'VTI');
    await user.tab();
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 200));
    });
    fireEvent.change(screen.getByRole('textbox', { name: 'Shares, Traditional IRA VTI' }), { target: { value: '10' } });
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 400));
    });
    expect(store.getState().inputs?.accounts.map((a) => a.id)).toEqual(['acc-trad-ira']);
    expect(store.getState().results?.totalValueBefore).toBe(3750);
    expect(screen.queryByText(NO_REBALANCED_ACCOUNT_MESSAGE)).not.toBeInTheDocument();
  });
});

describe('step 7', () => {
  it('says so when every holding is already in its preferred account type', async () => {
    seed([
      {
        path: 'portfolio.holdings',
        // Taxable is international stock's preferred account type, so nothing is flagged.
        value: [{ id: 'hld-brok-vxus', accountId: EXAMPLE_BROKERAGE_ID, securityId: 'sec-vxus', shares: 20 }],
      },
      { path: 'investing.targetMix', value: '100-0' },
    ]);
    const user = userEvent.setup();
    render(<RebalancerPage />);
    await user.click(within(step('Where to hold what')).getByRole('button', { name: 'Open' }));
    expect(step('Where to hold what')).toHaveTextContent('Every holding is in its preferred account type.');
  });
});

describe('step 1 add class', () => {
  it('adds a built-in class, and a custom one, then removes the custom one', async () => {
    seed();
    const user = userEvent.setup();
    render(<RebalancerPage />);
    const mix = () => step('Target mix');
    expect(within(mix()).queryByRole('button', { name: /^Remove/ })).not.toBeInTheDocument();
    await user.click(within(mix()).getByRole('button', { name: '+ Add class' }));

    const picker = within(mix()).getByRole('combobox', { name: 'Class to add' });
    expect(within(picker).getAllByRole('option').map((o) => o.textContent)).toEqual(['Cash', 'Other', 'Custom']);
    // Every class here is held, so none may be removed yet.
    expect(within(mix()).queryByRole('button', { name: /^Remove/ })).not.toBeInTheDocument();

    await user.click(within(mix()).getByRole('button', { name: 'Add' }));
    expect(last(profile().portfolio.classTargets)).toEqual({ accountId: null, assetClass: 'cash', target: 0 });
    expect(within(mix()).getByRole('slider', { name: 'Cash' })).toHaveAttribute('aria-valuenow', '0');
    expect(within(mix()).getByRole('button', { name: 'Remove Cash' })).toBeInTheDocument();

    await user.selectOptions(within(mix()).getByRole('combobox', { name: 'Class to add' }), 'Custom');
    const add = within(mix()).getByRole('button', { name: 'Add' });
    expect(add).toBeDisabled();
    await user.type(within(mix()).getByRole('textbox', { name: 'Custom class name' }), 'Gold');
    await user.click(add);
    expect(profile().portfolio.customAssetClasses).toEqual([{ id: 'cac-1', label: 'Gold' }]);
    expect(within(mix()).getByRole('slider', { name: 'Gold' })).toBeInTheDocument();

    await user.click(within(mix()).getByRole('button', { name: 'Remove Gold' }));
    expect(profile().portfolio.customAssetClasses).toEqual([]);
    expect(within(mix()).queryByRole('slider', { name: 'Gold' })).not.toBeInTheDocument();

    await user.click(within(mix()).getByRole('button', { name: 'Done' }));
    expect(within(mix()).queryByRole('button', { name: 'Remove Cash' })).not.toBeInTheDocument();
    expect(within(mix()).getByRole('button', { name: '+ Add class' })).toBeInTheDocument();
  });

  it('switches a preset to Custom when a class is added', async () => {
    seed([{ path: 'investing.targetMix', value: '60-40' }]);
    const user = userEvent.setup();
    render(<RebalancerPage />);
    await user.click(within(step('Target mix')).getByRole('button', { name: '+ Add class' }));
    await user.selectOptions(within(step('Target mix')).getByRole('combobox', { name: 'Class to add' }), 'other');
    await user.click(within(step('Target mix')).getByRole('button', { name: 'Add' }));
    expect(profile().investing.targetMix).toBe('custom');
    expect(screen.getByRole('button', { name: 'Custom' })).toHaveAttribute('aria-pressed', 'true');
    expect(profile().portfolio.classTargets.filter((t) => t.accountId === null).map((t) => [t.assetClass, t.target])).toEqual([
      ['us-stock', 0.45],
      ['intl-stock', 0.15],
      ['bonds', 0.4],
      ['cash', 0],
      ['reits', 0],
      ['other', 0],
    ]);
  });
});

describe('step 3 Auto', () => {
  it('offers Auto with the normal amount while a typed amount differs, and goes back to it', async () => {
    seed();
    const user = userEvent.setup();
    render(<RebalancerPage />);
    const cash = step('New cash');
    // The Roth's normal amount is $0 (no IRA contribution), so it offers nothing; the brokerage's is $500.
    expect(within(cash).getAllByRole('button', { name: /Auto/ }).map((b) => b.textContent)).toEqual(['Auto $500']);
    await user.click(within(cash).getByRole('button', { name: 'Brokerage: back to Auto $500' }));
    expect(profile().portfolio.newCash).toEqual([{ id: EXAMPLE_ROTH_ID, amount: 500 }]);
    expect(within(cash).getByRole('textbox', { name: 'Brokerage' })).toHaveValue('$500');
    expect(within(cash).queryByRole('button', { name: /Auto/ })).not.toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 1, name: 'What should my $1,000 buy?' })).toBeInTheDocument();
  });

  it('offers nothing while the typed amount equals the normal one', () => {
    seed([{ path: 'portfolio.newCash', value: [{ id: EXAMPLE_BROKERAGE_ID, amount: 500 }] }]);
    render(<RebalancerPage />);
    expect(within(step('New cash')).queryByRole('button', { name: /Auto/ })).not.toBeInTheDocument();
  });
});

describe('step 5 math', () => {
  it('groups the math per trade under numbered headings in the engine\'s order', () => {
    seed();
    render(<RebalancerPage />);
    fireEvent.click(within(step('Do this')).getByRole('button', { name: 'Show the math for Do this' }));
    const panel = within(step('Do this')).getByRole('dialog', { name: 'Show the math for Do this' });
    const headings = Array.from(panel.querySelectorAll('.whitespace-pre')).map((el) => el.textContent);
    expect(headings).toEqual([
      '1  Roth IRA  sell VTI',
      '2  Brokerage  buy VXUS',
      '3  Roth IRA  buy VXUS',
      '4  Roth IRA  buy BND',
      '5  Roth IRA  buy VNQ',
    ]);
    // The trade list above stays grouped by account.
    expect(within(step('Do this')).getAllByRole('region').map((r) => r.getAttribute('aria-label'))).toEqual([
      'Roth IRA trades',
      'Brokerage trades',
    ]);
  });
});
