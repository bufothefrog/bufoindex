/**
 * The rebuilt paycheck page (app/(site)/tools/paycheck-allocator): seven
 * steps read from the shared profile, the run store's result and its trace.
 * Seeded with the approved artboard's example (the default profile, age 30,
 * a 50% match up to 6%, 4% in, an HSA and a $200 Roth IRA), it shows the
 * artboard's figures; edits write through to the profile and re-run;
 * failing input rules replace steps 4 to 7 with one line.
 */

import React from 'react';
import { renderToString } from 'react-dom/server';
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import PaycheckPage, { metadata } from '@/app/(site)/tools/paycheck-allocator/page';
import type { Write } from '@/lib/fields/types';
import { usePaycheckStore } from '@/lib/store/paycheckStore';
import { usePreferencesStore } from '@/lib/store/preferencesStore';
import { useProfileStore } from '@/lib/store/profileStore';
import { clearBrowserState, resetProfileStore } from '@/test/utils/stores';

const store = usePaycheckStore;
const profile = () => useProfileStore.getState().profile;
const step = (title: string) => screen.getByRole('listitem', { name: new RegExp(title) });
const queryStep = (title: string) => screen.queryByRole('listitem', { name: new RegExp(title) });

/** An element's text without its closed peeks (their lines are in the DOM, hidden) and their "i" buttons. */
function visibleText(element: HTMLElement): string {
  const copy = element.cloneNode(true) as HTMLElement;
  copy.querySelectorAll('[role="dialog"][hidden], button[aria-label^="Show the math"]').forEach((node) => node.remove());
  return copy.textContent ?? '';
}

const EXAMPLE: Write[] = [
  { path: 'person.age', value: 30 },
  { path: 'workplace.matchPercent', value: 0.5 },
  { path: 'workplace.matchLimit', value: 0.06 },
  { path: 'workplace.contributionPercent', value: 0.04 },
  { path: 'hsa.eligible', value: true },
  { path: 'ira.roth', value: true },
  { path: 'ira.rothMonthly', value: 200 },
];

function seed(extra: Write[] = []) {
  useProfileStore.getState().setValues([...EXAMPLE, ...extra]);
}

/** Lets the run store's debounced run land. */
async function settle() {
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 200));
  });
}

let consoleError: ReturnType<typeof vi.spyOn>;

beforeEach(() => {
  clearBrowserState();
  resetProfileStore();
  store.getState().reset();
  usePreferencesStore.getState().setShowMath(false);
  usePreferencesStore.getState().setDisplayMode('nominal');
  consoleError = vi.spyOn(console, 'error').mockImplementation(() => {});
});

afterEach(() => {
  cleanup();
  consoleError.mockRestore();
  vi.restoreAllMocks();
});

describe('page shell', () => {
  it("sets the paycheck color on its root, so the highlight inside is that calculator's", () => {
    resetProfileStore({ hydrated: false });
    const html = renderToString(<PaycheckPage />);
    expect(html.startsWith('<div data-calculator="paycheck" class="contents">')).toBe(true);
  });

  it('takes its title and description from the registry', () => {
    expect(metadata.title).toBe('Paycheck Allocator');
  });

  it('renders steps 1 to 3 from the default profile on the server, with no results', () => {
    resetProfileStore({ hydrated: false });
    const html = renderToString(<PaycheckPage />);
    expect(html).toContain('Where should my $2,550 go?');
    expect(html).toContain('Paycheck');
    expect(html).toContain('Accounts');
    expect(html).toContain('Loading results');
    expect(html).not.toContain('Do this each paycheck');
  });

  it('shows no results before hydration, then the allocation of the profile', () => {
    resetProfileStore({ hydrated: false });
    render(<PaycheckPage />);
    expect(queryStep('Do this each paycheck')).not.toBeInTheDocument();
    act(() => useProfileStore.setState({ hasHydrated: true }));
    expect(step('Do this each paycheck')).toBeInTheDocument();
    expect(consoleError).not.toHaveBeenCalled();
  });

  it('strips a query on arrival', () => {
    window.history.replaceState(null, '', '/tools/paycheck-allocator?c=500');
    render(<PaycheckPage />);
    expect(window.location.search).toBe('');
    expect(step('Do this each paycheck')).toBeInTheDocument();
  });

  it('says "my paycheck" without a take-home', () => {
    seed([{ path: 'income.netPerPaycheck', value: 0 }]);
    render(<PaycheckPage />);
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Where should my paycheck go?');
  });
});

describe('the artboard example', () => {
  beforeEach(() => seed());

  it('titles the page with the take-home and shows the settings', () => {
    render(<PaycheckPage />);
    expect(screen.getByRole('heading', { level: 1, name: 'Where should my $2,550 go?' })).toBeInTheDocument();
    const settings = screen.getByRole('group', { name: 'Settings' });
    expect(within(settings).getAllByRole('button').map((b) => b.textContent)).toEqual([
      'Every 2 weeks',
      'Single, CA',
      'Age 30',
      'Assumptions',
      'Future dollars',
    ]);
    expect(screen.getByRole('switch', { name: 'Show math' })).toHaveAttribute('aria-checked', 'false');
  });

  it('shows the seven steps, both wires and the artboard figures', () => {
    render(<PaycheckPage />);
    expect(
      within(screen.getByRole('list', { name: 'Paycheck steps' }))
        .getAllByRole('heading', { level: 3 })
        .map((h) => h.textContent)
    ).toEqual([
      '1Paycheck',
      '2Spending',
      '3Accounts',
      '4In order',
      '5Do this each paycheck',
      '6In 10 years',
      '7Set it up at work',
    ]);
    expect(screen.getByText('$2,550')).toBeInTheDocument();
    expect(screen.getByText('$2,550 - $1,385 - $138 = $1,027')).toBeInTheDocument();
    expect(screen.getByText('$1,027 a paycheck')).toBeInTheDocument();
    expect(within(step('Paycheck')).getByRole('textbox', { name: 'Before tax' })).toHaveValue('$4,000');
    expect(within(step('Spending')).getByRole('textbox', { name: 'Bills a month' })).toHaveValue('$3,000');

    const accounts = within(step('Accounts')).getAllByRole('button', { expanded: false }).map((b) => b.textContent);
    expect(accounts).toEqual([
      '401(k)4% in, 50% match to 6%',
      'HSAself, $0 a month',
      'Roth IRA$200 a month',
      'Taxable investing$500 a month',
      'Emergency fund$9,000, 3 months',
      '+ Add account or debt',
    ]);

    const order = step('In order');
    expect(order.querySelectorAll('.border-t').length).toBe(6);
    expect(Array.from(order.querySelectorAll('.border-t')).map((row) => visibleText(row as HTMLElement))).toEqual([
      'Short401(k) match$80',
      'NoneDebt above 7%',
      'FullEmergency fund$9,000',
      'OpenHSA$169',
      'OpenRoth IRA$196',
      'Open401(k)$582',
    ]);
    // A row without a figure has no peek.
    expect(within(order).getAllByRole('button', { name: /^Show the math/ })).toHaveLength(5);

    const plan = step('Do this each paycheck');
    expect(plan).toHaveAttribute('data-variant', 'result');
    expect(within(plan).getAllByRole('listitem').map(visibleText)).toEqual([
      '401(k) 4% -> 6%adds $40 match$80',
      'HSA$169',
      'Roth IRA$92 -> $288$196',
      '401(k) 6% -> 20.5%$582',
    ]);
    expect(plan).toHaveTextContent('$0 left');

    const tenYear = step('In 10 years');
    expect(tenYear).toHaveTextContent('+$424,794');
    expect(within(tenYear).getAllByRole('img').map((img) => img.getAttribute('aria-label'))).toEqual([
      'Today $193,889',
      'This plan $618,683',
    ]);
  });

  it('opens a peek with the trace lines', async () => {
    const user = userEvent.setup();
    render(<PaycheckPage />);
    await user.click(within(step('Do this each paycheck')).getByRole('button', { name: 'Show the math for HSA' }));
    expect(screen.getByRole('dialog', { name: 'Show the math for HSA' })).toHaveTextContent(
      '$4,400 / 26 = $169.23 to the limit'
    );
    await user.click(screen.getByRole('button', { name: 'Show the math for 401(k) match' }));
    expect(screen.getByRole('dialog', { name: 'Show the math for 401(k) match' })).toHaveTextContent(
      '($6,240 - $4,160) / 26 = $80 a paycheck short'
    );
    await user.click(screen.getByRole('button', { name: 'Show the math for the 10-year difference' }));
    expect(screen.getByRole('dialog', { name: 'Show the math for the 10-year difference' })).toHaveTextContent(
      '$618,683.49 - $193,889.06 = +$424,794.43'
    );
  });

  it('with Show math on, shows the math under steps 1, 2, 4, 5 and 6 and no peeks', async () => {
    const user = userEvent.setup();
    render(<PaycheckPage />);
    await user.click(screen.getByRole('switch', { name: 'Show math' }));
    expect(screen.queryAllByRole('button', { name: /^Show the math/ })).toHaveLength(0);
    const panel = (title: string) => within(step(title)).getByTestId('math-panel');
    expect(panel('Paycheck')).toHaveTextContent('$4,000 - $160 pre-tax 401(k) - $1,290 taxes = $2,550 take-home');
    expect(panel('Spending')).toHaveTextContent('$3,000 x 12 / 26 = $1,384.62 bills');
    expect(panel('In order')).toHaveTextContent('401(k) match Short $80');
    expect(panel('Do this each paycheck')).toHaveTextContent('401(k) 4% -> 6% $80');
    expect(panel('Do this each paycheck')).toHaveTextContent('$0 left');
    expect(panel('In 10 years')).toHaveTextContent('10 years, invested at 7% a year, cash at 4%');
    expect(within(step('Accounts')).queryByTestId('math-panel')).not.toBeInTheDocument();
    expect(within(step('Set it up at work')).queryByTestId('math-panel')).not.toBeInTheDocument();
  });

  it("switches step 6 to today's dollars and back, a display preference only", async () => {
    const user = userEvent.setup();
    render(<PaycheckPage />);
    await user.click(screen.getByRole('button', { name: 'Future dollars' }));
    expect(usePreferencesStore.getState().displayMode).toBe('today');
    expect(screen.getByRole('button', { name: "Today's dollars" })).toHaveAccessibleDescription('Switches step 6 to future dollars');
    // 3% a year over ten years: $618,683.49 / 1.03^10 = $460,358.62.
    expect(step('In 10 years')).toHaveTextContent('+$316,087');
    expect(step('In 10 years')).toHaveTextContent('$460,359');
    expect(store.getState().results?.trace.projection.plan.tenYear).toBeCloseTo(618683.49, 1);
    await user.click(screen.getByRole('button', { name: "Today's dollars" }));
    expect(step('In 10 years')).toHaveTextContent('+$424,794');
  });

  it('copies the plan as plain text', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText } });
    render(<PaycheckPage />);
    await act(async () => {
      fireEvent.click(within(step('Do this each paycheck')).getByRole('button', { name: 'Copy' }));
    });
    expect(writeText).toHaveBeenCalledWith(
      [
        'Each paycheck: $1,027 to place',
        '401(k) 4% -> 6%: $80 (adds $40 match)',
        'HSA: $169',
        'Roth IRA: $196 ($92 -> $288)',
        '401(k) 6% -> 20.5%: $582',
        '$0 left',
      ].join('\n')
    );
    expect(within(step('Do this each paycheck')).getByRole('button', { name: 'Copied' })).toBeInTheDocument();
  });

  it('opens step 7 with the three levels, every allocation at the advanced level, and Copy', async () => {
    const user = userEvent.setup();
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText } });
    render(<PaycheckPage />);
    const setup = step('Set it up at work');
    expect(within(setup).queryByRole('group', { name: 'Automation level' })).not.toBeInTheDocument();
    await user.click(within(setup).getByRole('button', { name: 'Open' }));
    expect(within(setup).getByRole('button', { name: 'Close' })).toHaveAttribute('aria-expanded', 'true');
    expect(within(setup).getByRole('button', { name: 'Intermediate' })).toHaveAttribute('aria-pressed', 'true');
    expect(setup).toHaveTextContent('Account 2 - Primary Investment/Savings: $1,027');
    await user.click(within(setup).getByRole('button', { name: 'Advanced' }));
    expect(setup).toHaveTextContent('Account 5 - 401k (Roth + Traditional): $582');
    await user.click(within(setup).getByRole('button', { name: 'Copy' }));
    expect(writeText).toHaveBeenCalledWith(expect.stringMatching(/^Advanced Setup \(Multi-Account Split\)\n/));
  });
});

describe('editing', () => {
  beforeEach(() => seed());

  it('opens the 401(k) row; "You put in" writes the profile and changes the plan', async () => {
    const user = userEvent.setup();
    render(<PaycheckPage />);
    const accounts = step('Accounts');
    await user.click(within(accounts).getByRole('button', { name: /^401\(k\)/ }));
    const row = within(accounts).getByRole('region', { name: '401(k)' });
    expect(within(row).getAllByRole('slider').map((s) => [s.getAttribute('aria-label'), s.getAttribute('aria-valuenow')])).toEqual([
      ['Match rate', '50'],
      ['Matched up to', '6'],
      ['You put in', '4'],
    ]);
    expect(within(row).getByRole('button', { name: 'Traditional' })).toHaveAttribute('aria-pressed', 'true');

    const box = within(row).getByRole('textbox', { name: 'You put in' });
    await user.clear(box);
    await user.type(box, '6{Enter}');
    expect(profile().workplace.contributionPercent).toBe(0.06);
    await settle();
    // At 6% the match is full: no match line, and the 401(k) match row is Full.
    const plan = within(step('Do this each paycheck')).getAllByRole('listitem').map(visibleText);
    expect(plan[0]).toBe('HSA$169');
    expect(visibleText(step('In order'))).toContain('Full401(k) match');

    // Split shows a fourth slider, the Roth part.
    await user.click(within(row).getByRole('button', { name: 'Split' }));
    expect(profile().workplace.contributionType).toBe('split');
    expect(within(row).getByRole('slider', { name: 'Roth part' })).toBeInTheDocument();

    await user.click(within(row).getByRole('button', { name: 'Done' }));
    expect(within(accounts).queryByRole('region', { name: '401(k)' })).not.toBeInTheDocument();
  });

  it('opens one row at a time', async () => {
    const user = userEvent.setup();
    render(<PaycheckPage />);
    const accounts = step('Accounts');
    await user.click(within(accounts).getByRole('button', { name: /^HSA/ }));
    expect(within(accounts).getByRole('region', { name: 'HSA' })).toHaveTextContent('Invested');
    await user.click(within(accounts).getByRole('button', { name: /^Emergency fund/ }));
    expect(within(accounts).queryByRole('region', { name: 'HSA' })).not.toBeInTheDocument();
    const fund = within(accounts).getByRole('region', { name: 'Emergency fund' });
    expect(within(fund).getAllByRole('slider').map((s) => s.getAttribute('aria-label'))).toEqual(['Balance', 'Months of bills', 'APY']);
    expect(within(fund).queryByRole('button', { name: /^Remove/ })).not.toBeInTheDocument();
  });

  it('adds a debt, edits it, and removes it', async () => {
    const user = userEvent.setup();
    render(<PaycheckPage />);
    const accounts = step('Accounts');
    await user.click(within(accounts).getByRole('button', { name: '+ Add account or debt' }));
    const chooser = within(accounts).getByRole('group', { name: 'Add account or debt' });
    expect(within(chooser).getAllByRole('button').map((b) => b.textContent)).toEqual(['Traditional IRA', 'Debt']);
    await user.click(within(chooser).getByRole('button', { name: 'Debt' }));
    expect(profile().debts).toHaveLength(1);

    const row = within(accounts).getByRole('region', { name: 'Debt 1' });
    await user.type(within(row).getByRole('textbox', { name: 'Debt name' }), 'Card');
    expect(profile().debts[0].name).toBe('Card');
    const rate = within(accounts).getByRole('textbox', { name: 'Rate' });
    await user.clear(rate);
    await user.type(rate, '24{Enter}');
    const balance = within(accounts).getByRole('textbox', { name: 'Balance' });
    await user.clear(balance);
    await user.type(balance, '4000{Enter}');
    expect(profile().debts[0]).toMatchObject({ balance: 4000, interestRate: 0.24 });
    await settle();
    expect(visibleText(step('In order'))).toContain('ShortDebt above 7%');

    const card = within(accounts).getByRole('region', { name: 'Card' });
    expect(within(card).getAllByRole('slider')).toHaveLength(3);
    await user.click(within(card).getByRole('button', { name: 'More' }));
    expect(within(card).getAllByRole('slider').map((s) => s.getAttribute('aria-label'))).toEqual(['Extra payment']);
    await user.click(within(card).getByRole('button', { name: 'Interest is tax-deductible' }));
    expect(profile().debts[0].taxDeductible).toBe(true);

    await user.click(within(card).getByRole('button', { name: 'Remove Card' }));
    expect(profile().debts).toEqual([]);
    expect(within(accounts).queryByRole('region', { name: 'Card' })).not.toBeInTheDocument();
  });

  it('removes the HSA and adds it back', async () => {
    const user = userEvent.setup();
    render(<PaycheckPage />);
    const accounts = step('Accounts');
    await user.click(within(accounts).getByRole('button', { name: /^HSA/ }));
    await user.click(within(accounts).getByRole('button', { name: 'Remove HSA' }));
    expect(profile().hsa.eligible).toBe(false);
    await user.click(within(accounts).getByRole('button', { name: '+ Add account or debt' }));
    await user.click(within(accounts).getByRole('button', { name: 'HSA' }));
    expect(profile().hsa.eligible).toBe(true);
    expect(within(accounts).getByRole('region', { name: 'HSA' })).toBeInTheDocument();
  });

  it('adds and removes a bonus in step 1', async () => {
    const user = userEvent.setup();
    render(<PaycheckPage />);
    const pay = step('Paycheck');
    await user.click(within(pay).getByRole('button', { name: '+ Add bonus' }));
    expect(profile().income.hasBonus).toBe(true);
    const bonus = within(pay).getByRole('group', { name: 'Bonus' });
    await user.click(within(bonus).getByRole('button', { name: 'Quarterly' }));
    expect(profile().income.bonusFrequency).toBe('quarterly');
    await user.click(within(bonus).getByRole('button', { name: 'Remove bonus' }));
    expect(profile().income.hasBonus).toBe(false);
    expect(within(pay).getByRole('button', { name: '+ Add bonus' })).toBeInTheDocument();
  });

  it('opens one setting panel at a time and closes it on Escape or a second tap', async () => {
    const user = userEvent.setup();
    render(<PaycheckPage />);
    const frequency = screen.getByRole('button', { name: 'Every 2 weeks' });
    await user.click(frequency);
    expect(frequency).toHaveAttribute('aria-expanded', 'true');
    await user.click(within(screen.getByRole('region', { name: 'Pay frequency' })).getByRole('button', { name: 'Every week' }));
    expect(profile().income.frequency).toBe('weekly');
    expect(within(screen.getByRole('group', { name: 'Settings' })).getByRole('button', { name: 'Every week' })).toHaveAttribute(
      'aria-expanded',
      'true'
    );

    await user.click(screen.getByRole('button', { name: 'Assumptions' }));
    expect(screen.queryByRole('region', { name: 'Pay frequency' })).not.toBeInTheDocument();
    const assumptions = screen.getByRole('region', { name: 'Assumptions' });
    await user.click(within(assumptions).getByRole('button', { name: /^Optimizer/ }));
    expect(profile().assumptions.paycheck.riskTolerance).toBe('optimizer');
    expect(within(assumptions).getByRole('combobox', { name: 'Expected tax bracket in retirement' })).toBeInTheDocument();

    await user.keyboard('{Escape}');
    expect(screen.queryByRole('region', { name: 'Assumptions' })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Assumptions' })).toHaveFocus();

    await user.click(screen.getByRole('button', { name: 'Age 30' }));
    const age = within(screen.getByRole('region', { name: 'Age' })).getByRole('textbox', { name: 'Age' });
    await user.clear(age);
    await user.type(age, '41{Enter}');
    expect(profile().person.age).toBe(41);
    await user.click(screen.getByRole('button', { name: 'Age 41' }));
    expect(screen.queryByRole('region', { name: 'Age' })).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Single, CA' }));
    const tax = screen.getByRole('region', { name: 'Filing status and state' });
    await user.selectOptions(within(tax).getByRole('combobox', { name: 'State you live in' }), 'TX');
    expect(profile().person.state).toBe('TX');
    expect(screen.getByRole('button', { name: 'Single, TX' })).toBeInTheDocument();
  });
});

describe('other states', () => {
  it('bills above take-home: the wire says so and there is nothing to place', () => {
    seed([{ path: 'spending.necessaryMonthly', value: 6000 }]);
    render(<PaycheckPage />);
    expect(screen.getByText('$2,550 - $2,769 - $138 = -$358, $0 to place')).toBeInTheDocument();
    expect(step('Do this each paycheck')).toHaveTextContent('Nothing to place.');
    expect(queryStep('In 10 years')).not.toBeInTheDocument();
    expect(queryStep('Set it up at work')).not.toBeInTheDocument();
  });

  it('take-home above gross: the step says so and steps 4 to 7 give way to one line', async () => {
    seed([{ path: 'income.netPerPaycheck', value: 5000 }]);
    render(<PaycheckPage />);
    expect(within(step('Paycheck')).getByRole('alert')).toHaveTextContent('Take-home pay is above gross pay');
    expect(queryStep('In order')).not.toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent('Set take-home at or below pay before tax to see the plan.');
  });

  it('fun at least above fun at most: step 2 says so, then fixing it brings the plan back', async () => {
    const user = userEvent.setup();
    seed([{ path: 'spending.funMoneyMin', value: 900 }]);
    render(<PaycheckPage />);
    expect(within(step('Spending')).getByRole('alert')).toHaveTextContent('The minimum is above the maximum');
    expect(screen.getByRole('status')).toHaveTextContent('Set fun at least at or below fun at most to see the plan.');
    const max = within(step('Spending')).getByRole('textbox', { name: 'Fun, at most' });
    await user.clear(max);
    await user.type(max, '1000{Enter}');
    await waitFor(() => expect(step('Do this each paycheck')).toBeInTheDocument());
  });

  it('no 401(k): no 401(k) row, and its steps say None', () => {
    seed([{ path: 'workplace.has401k', value: false }]);
    render(<PaycheckPage />);
    expect(within(step('Accounts')).queryByRole('button', { name: /^401\(k\)/ })).not.toBeInTheDocument();
    const order = visibleText(step('In order'));
    expect(order).toContain('None401(k) match');
    expect(order).toContain('None401(k)');
  });

  it('no accounts at all: only the emergency fund, the rest goes to taxable', () => {
    seed([
      { path: 'workplace.has401k', value: false },
      { path: 'hsa.eligible', value: false },
      { path: 'ira.roth', value: false },
      { path: 'investing.taxableMonthlyContribution', value: 0 },
    ]);
    render(<PaycheckPage />);
    expect(within(step('Accounts')).getAllByRole('button', { expanded: false }).map((b) => b.textContent)).toEqual([
      'Emergency fund$9,000, 3 months',
      '+ Add account or debt',
    ]);
    const plan = within(step('Do this each paycheck')).getAllByRole('listitem').map(visibleText);
    expect(plan[plan.length - 1]).toMatch(/^Taxable/);
  });

  it('extra payments on a low-interest debt show as a Note row after the steps', () => {
    seed([
      {
        path: 'debts',
        value: [{ id: 'd1', name: 'Car', balance: 8000, interestRate: 0.04, minimumPayment: 200, extraPayment: 100, taxDeductible: false }],
      },
    ]);
    render(<PaycheckPage />);
    const rows = Array.from(step('In order').querySelectorAll('.border-t')).map((row) => visibleText(row as HTMLElement));
    // $100 x 12 x (7% - 4%) = $36 a year.
    expect(rows[rows.length - 1]).toBe('NoteLow-Interest Debt Prepayment$36 a year');
  });
});
