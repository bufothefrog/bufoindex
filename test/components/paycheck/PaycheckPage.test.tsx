/**
 * The paycheck page (app/(site)/tools/paycheck-allocator) as a guided flow:
 * stages read from the shared profile, the run store's result and its trace.
 * A new visitor starts at Your paycheck and reveals the rest with Next and
 * the "+ name" buttons, on the default profile's figures; a visitor with
 * saved answers and no guide state sees everything. Seeded with the
 * artboard's example (the default profile, age 30, a 50% match up to 6%, 4%
 * in, an HSA and a $200 Roth IRA), it shows the artboard's figures; edits
 * write through to the profile and re-run; failing input rules replace the
 * answer with one line.
 */

import React from 'react';
import { renderToString } from 'react-dom/server';
import { act, cleanup, render, screen, waitFor, within } from '@testing-library/react';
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
/** An off-flow card (FlowAside) by its title, opened. */
function openAside(title: string): HTMLElement {
  const card = screen.getByRole('region', { name: title });
  const toggle = within(card).getByRole('button', { name: title });
  if (toggle.getAttribute('aria-expanded') !== 'true') act(() => toggle.click());
  return card;
}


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
  usePreferencesStore.getState().setDisplayMode('nominal');
  usePreferencesStore.setState({ guide: {} });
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

  it('renders Your paycheck alone on the server, with Next', () => {
    resetProfileStore({ hydrated: false });
    const html = renderToString(<PaycheckPage />);
    expect(html).toContain('Where should my $2,550 go?');
    expect(html).toContain('Your paycheck');
    expect(html).toContain('Next');
    expect(html).not.toContain('Spending');
    expect(html).not.toContain('Each paycheck');
  });

  it('shows no results before hydration, then the allocation of the profile', () => {
    seed();
    useProfileStore.setState({ hasHydrated: false });
    render(<PaycheckPage />);
    expect(queryStep('Each paycheck')).not.toBeInTheDocument();
    act(() => useProfileStore.setState({ hasHydrated: true }));
    expect(step('Each paycheck')).toBeInTheDocument();
    expect(consoleError).not.toHaveBeenCalled();
  });

  it('strips a query on arrival', () => {
    seed();
    window.history.replaceState(null, '', '/tools/paycheck-allocator?c=500');
    render(<PaycheckPage />);
    expect(window.location.search).toBe('');
    expect(step('Each paycheck')).toBeInTheDocument();
  });

  it('says "my paycheck" without a take-home', () => {
    seed([{ path: 'income.netPerPaycheck', value: 0 }]);
    render(<PaycheckPage />);
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Where should my paycheck go?');
  });
});

describe('a first visit', () => {
  const headings = () =>
    within(screen.getByRole('list', { name: 'Paycheck steps' }))
      .getAllByRole('heading', { level: 3 })
      .map((h) => h.textContent);

  beforeEach(() => usePreferencesStore.getState().setDisplayMode('today'));

  it('starts at Your paycheck, and each Next reveals the next stage and moves focus to its title', async () => {
    const user = userEvent.setup();
    render(<PaycheckPage />);
    expect(headings()).toEqual(['1Your paycheck']);
    expect(usePreferencesStore.getState().guide.paycheck).toEqual({ reached: 1, open: 0 });
    const pay = step('Your paycheck');
    expect(within(pay).getAllByRole('slider').map((s) => s.getAttribute('aria-label'))).toEqual(['Before tax', 'Take-home', 'Age']);
    expect(within(pay).getByRole('button', { name: 'Every 2 weeks' })).toHaveAttribute('aria-pressed', 'true');
    expect(within(pay).getByRole('textbox', { name: 'Age' })).toHaveValue('25');
    expect(screen.queryByRole('group', { name: 'Settings' })).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Next' }));
    expect(headings()).toEqual(['1Your paycheck', '2Spending']);
    expect(document.activeElement).toBe(screen.getByRole('heading', { name: 'Spending' }));
    expect(step('Spending').className).toContain('panel-open');
    expect(within(step('Your paycheck')).queryByRole('button', { name: 'Next' })).not.toBeInTheDocument();
    expect(screen.getByText('$2,550')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Next' }));
    expect(headings()).toEqual(['1Your paycheck', '2Spending', '3What you have']);
    expect(document.activeElement).toBe(screen.getByRole('heading', { name: 'What you have' }));
    expect(screen.getByText('$2,550 - $1,385 - $138 = $1,027')).toBeInTheDocument();
    // A first pass: the example accounts leave the shared profile and the stage asks for the visitor's own.
    expect(profile().workplace.has401k).toBe(false);
    expect(profile().investing.taxableMonthlyContribution).toBe(0);
    expect(profile().cash.emergencyFundBalance).toBe(0);
    expect(profile().portfolio.accounts).toEqual([]);
    const have = step('What you have');
    expect(within(have).queryAllByRole('button', { expanded: false })).toEqual([]);
    expect(within(within(have).getByRole('group', { name: 'Add account' })).getAllByRole('button').map((b) => b.textContent)).toEqual([
      '401(k)',
      'HSA',
      'Roth IRA',
      'Traditional IRA',
      'Taxable',
      'Emergency fund',
      'Debt',
    ]);
    expect(within(have).queryByRole('button', { name: 'Next' })).not.toBeInTheDocument();
    await user.click(within(have).getByRole('button', { name: 'No more accounts' }));
    expect(within(have).queryByRole('group', { name: 'Add account' })).not.toBeInTheDocument();
    expect(within(have).getByRole('button', { name: '+ Add account' })).toHaveAttribute('aria-expanded', 'false');

    await settle();
    await user.click(within(have).getByRole('button', { name: 'Next' }));
    expect(headings()).toEqual(['1Your paycheck', '2Spending', '3What you have', '4In order', '5Each paycheck']);
    expect(document.activeElement).toBe(screen.getByRole('heading', { name: 'In order' }));
    expect(step('Each paycheck').className).toContain('panel-open');
    expect(screen.queryByRole('button', { name: 'Next' })).not.toBeInTheDocument();
    // With no accounts the whole $1,027 goes to the emergency fund, $0 of its $9,000.
    expect(screen.getByText('$1,027 to place')).toBeInTheDocument();
    expect(screen.getByText('$1,027 a paycheck')).toBeInTheDocument();
    expect(within(step('Each paycheck')).getAllByRole('listitem').map(visibleText)).toEqual(['Emergency fund$1,027']);
    expect(step('Each paycheck')).toHaveTextContent('$0 left');

    // The chain ends at In 10 years; Set it up at work and Assumptions sit off the flow below it.
    expect(screen.queryByRole('region', { name: 'Set it up at work' })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: '+ In 10 years' }));
    expect(document.activeElement).toBe(screen.getByRole('heading', { name: 'In 10 years' }));
    expect(headings()).toEqual(['1Your paycheck', '2Spending', '3What you have', '4In order', '5Each paycheck', '+1In 10 years']);
    expect(screen.queryByRole('button', { name: /^\+ (In 10|Set it|Assumptions|Year|Save|Social)/ })).not.toBeInTheDocument();
    expect(step('In 10 years')).toHaveTextContent('+$214,552');
    expect(within(step('In 10 years')).getAllByRole('img').map((img) => img.getAttribute('aria-label'))).toEqual([
      'Today $28,319',
      'This plan $242,871',
    ]);
    for (const title of ['Set it up at work', 'Assumptions']) {
      const card = screen.getByRole('region', { name: title });
      expect(card.closest('ol')).toBeNull();
      expect(within(card).getByRole('button', { name: title })).toHaveAttribute('aria-expanded', 'false');
    }
    // With no accounts the emergency fund is the one transfer.
    expect(within(openAside('Set it up at work')).getByRole('list')).toHaveTextContent('Emergency fund$1,027 a paycheck');
    expect(usePreferencesStore.getState().guide.paycheck).toEqual({ reached: 4, open: 1 });
    // Each calculator keeps its own guide.
    expect(usePreferencesStore.getState().guide.retirement).toBeUndefined();
    // The bonus is not on the page.
    expect(document.body.textContent).not.toMatch(/bonus/i);
  });

  it('a first pass adds a 401(k) and an emergency fund, each open at $0, then No more accounts and Next', async () => {
    const user = userEvent.setup();
    usePreferencesStore.getState().setGuide('paycheck', { reached: 2, open: 0 });
    render(<PaycheckPage />);
    await user.click(screen.getByRole('button', { name: 'Next' }));
    const have = step('What you have');
    await user.click(within(have).getByRole('button', { name: '401(k)' }));
    expect(profile().workplace.has401k).toBe(true);
    const plan401k = within(have).getByRole('region', { name: '401(k)' });
    expect(within(plan401k).getAllByRole('slider').map((s) => [s.getAttribute('aria-label'), s.getAttribute('aria-valuenow')])).toEqual([
      ['Match rate', '0'],
      ['Matched up to', '0'],
      ['You put in', '0'],
    ]);
    // The chips stay out while asking; the 401(k) has left them.
    expect(within(within(have).getByRole('group', { name: 'Add account' })).queryByRole('button', { name: '401(k)' })).not.toBeInTheDocument();
    for (const [name, value] of [['Match rate', '100'], ['Matched up to', '4']] as const) {
      const box = within(plan401k).getByRole('textbox', { name });
      await user.clear(box);
      await user.type(box, `${value}{Enter}`);
    }
    expect(profile().workplace).toMatchObject({ matchPercent: 1, matchLimit: 0.04, contributionPercent: 0 });

    await user.click(within(have).getByRole('button', { name: 'Emergency fund' }));
    const fund = within(have).getByRole('region', { name: 'Emergency fund' });
    expect(within(fund).getByRole('textbox', { name: 'Balance' })).toHaveValue('$0');
    await user.click(within(have).getByRole('button', { name: 'No more accounts' }));
    await user.click(within(fund).getByRole('button', { name: 'Done' }));
    expect(within(have).getAllByRole('button', { expanded: false }).map((b) => b.textContent)).toEqual([
      '401(k)0% in, 100% match to 4%',
      'Emergency fund$0, 3 months',
      '+ Add account',
    ]);
    await settle();
    await user.click(within(have).getByRole('button', { name: 'Next' }));
    // The match first (4% of $4,000), the rest to the emergency fund.
    expect(within(step('Each paycheck')).getAllByRole('listitem').map(visibleText)).toEqual([
      '401(k) 0% -> 4%adds $160 match$160',
      'Emergency fund$867',
    ]);
  });

  it('a visitor who left mid first pass is still asked: their accounts were never answered', async () => {
    const user = userEvent.setup();
    usePreferencesStore.getState().setGuide('paycheck', { reached: 2, open: 0 });
    useProfileStore.getState().setValues([{ path: 'person.age', value: 33 }]);
    render(<PaycheckPage />);
    expect(profile().workplace.has401k).toBe(true);
    await user.click(screen.getByRole('button', { name: 'Next' }));
    expect(profile().workplace.has401k).toBe(false);
    expect(within(step('What you have')).getByRole('button', { name: 'No more accounts' })).toBeInTheDocument();
  });

  it('accounts answered on another page are kept, and the stage has Next at once', async () => {
    const user = userEvent.setup();
    usePreferencesStore.getState().setGuide('paycheck', { reached: 2, open: 0 });
    useProfileStore.getState().setValues([{ path: 'ira.roth', value: true }, { path: 'ira.rothMonthly', value: 100 }]);
    render(<PaycheckPage />);
    await user.click(screen.getByRole('button', { name: 'Next' }));
    const have = step('What you have');
    expect(profile().workplace.has401k).toBe(true);
    expect(within(have).getByRole('button', { name: /^Roth IRA/ })).toBeInTheDocument();
    expect(within(have).queryByRole('button', { name: 'No more accounts' })).not.toBeInTheDocument();
    expect(within(have).getByRole('button', { name: 'Next' })).toBeInTheDocument();
  });

  it('a guide stored when the page had three what-ifs reads as In 10 years open', () => {
    usePreferencesStore.getState().setGuide('paycheck', { reached: 4, open: 3 });
    seed();
    render(<PaycheckPage />);
    expect(headings()).toEqual(['1Your paycheck', '2Spending', '3What you have', '4In order', '5Each paycheck', '+1In 10 years']);
    expect(screen.queryByRole('button', { name: /^\+ In 10/ })).not.toBeInTheDocument();
    expect(screen.getByRole('region', { name: 'Assumptions' })).toBeInTheDocument();
  });

  it('a stored guide state is where the next visit starts', () => {
    usePreferencesStore.getState().setGuide('paycheck', { reached: 3, open: 0 });
    seed();
    render(<PaycheckPage />);
    expect(headings()).toEqual(['1Your paycheck', '2Spending', '3What you have']);
    expect(within(step('What you have')).getByRole('button', { name: 'Next' })).toBeInTheDocument();
  });

  it('age 55 turns the Roth 401(k) into a traditional one', async () => {
    usePreferencesStore.getState().setGuide('paycheck', { reached: 4, open: 0 });
    const user = userEvent.setup();
    render(<PaycheckPage />);
    const age = within(step('Your paycheck')).getByRole('textbox', { name: 'Age' });
    await user.clear(age);
    await user.type(age, '55{Enter}');
    expect(profile().person.age).toBe(55);
    await settle();
    // Once the changed figures have rolled into place.
    await waitFor(() =>
      expect(within(step('Each paycheck')).getAllByRole('listitem').map(visibleText)).toEqual([
        'Roth IRA$331',
        '401(k) 8% -> 25.4%$696',
      ])
    );
  });
});

describe('the artboard example', () => {
  beforeEach(() => seed());

  it('titles the page with the take-home and has no settings row', () => {
    render(<PaycheckPage />);
    expect(screen.getByRole('heading', { level: 1, name: 'Where should my $2,550 go?' })).toBeInTheDocument();
    expect(screen.queryByRole('group', { name: 'Settings' })).not.toBeInTheDocument();
    expect(screen.queryByRole('switch', { name: 'Show math' })).not.toBeInTheDocument();
  });

  it('saved answers and no guide state: every stage, the wires and the artboard figures', () => {
    render(<PaycheckPage />);
    expect(usePreferencesStore.getState().guide.paycheck).toEqual({ reached: 4, open: 1 });
    expect(screen.queryByRole('button', { name: 'Next' })).not.toBeInTheDocument();
    expect(
      within(screen.getByRole('list', { name: 'Paycheck steps' }))
        .getAllByRole('heading', { level: 3 })
        .map((h) => h.textContent)
    ).toEqual([
      '1Your paycheck',
      '2Spending',
      '3What you have',
      '4In order',
      '5Each paycheck',
      '+1In 10 years',
    ]);
    expect(screen.getAllByRole('region').filter((r) => r.closest('ol') === null).map((r) => r.getAttribute('aria-label'))).toEqual([
      'Set it up at work',
      'Assumptions',
    ]);
    expect(screen.getByText('$2,550')).toBeInTheDocument();
    expect(screen.getByText('$2,550 - $1,385 - $138 = $1,027')).toBeInTheDocument();
    expect(screen.getByText('$1,027 to place')).toBeInTheDocument();
    expect(screen.getByText('$1,027 a paycheck')).toBeInTheDocument();
    expect(within(step('Your paycheck')).getByRole('textbox', { name: 'Before tax' })).toHaveValue('$4,000');
    expect(within(step('Your paycheck')).getByRole('textbox', { name: 'Age' })).toHaveValue('30');
    expect(within(step('Spending')).getByRole('textbox', { name: 'Bills a month' })).toHaveValue('$3,000');

    const accounts = within(step('What you have')).getAllByRole('button', { expanded: false }).map((b) => b.textContent);
    expect(accounts).toEqual([
      '401(k)4% in, 50% match to 6%',
      'HSAself, $0 a month',
      'Roth IRA$200 a month',
      'Taxable investing$500 a month',
      'Emergency fund$9,000, 3 months',
      '+ Add account',
    ]);
    // A visitor with saved answers keeps their accounts: the add chips wait behind "+ Add account".
    expect(within(step('What you have')).queryByRole('group', { name: 'Add account' })).not.toBeInTheDocument();
    expect(profile().workplace.has401k).toBe(true);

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
    // A row without a figure has no peek; the step's own i comes first.
    expect(within(order).getAllByRole('button', { name: /^Show the math/ })).toHaveLength(6);
    expect(within(order).getAllByRole('button', { name: /^Show the math/ })[0]).toHaveAccessibleName('Show the math for In order');

    const plan = step('Each paycheck');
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
    await user.click(within(step('Each paycheck')).getByRole('button', { name: 'Show the math for HSA' }));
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

  it("shows each step's math from the i beside its title", async () => {
    const user = userEvent.setup();
    render(<PaycheckPage />);
    const peek = async (title: string, name = title) => {
      await user.click(within(step(title)).getByRole('button', { name: `Show the math for ${name}` }));
      return screen.getByRole('dialog', { name: `Show the math for ${name}` });
    };
    expect(await peek('Your paycheck')).toHaveTextContent('$4,000 - $160 pre-tax 401(k) - $1,290 taxes = $2,550 take-home');
    expect(await peek('Spending')).toHaveTextContent('$3,000 x 12 / 26 = $1,384.62 bills');
    expect(await peek('In order')).toHaveTextContent('401(k) match Short $80');
    const plan = await peek('Each paycheck');
    expect(plan).toHaveTextContent('401(k) 4% -> 6% $80');
    expect(plan).toHaveTextContent('$0 left');
    expect(await peek('In 10 years', 'the 10-year difference')).toHaveTextContent('10 years, invested at 7% a year, cash at 4%');
    expect(within(step('What you have')).queryByRole('button', { name: /^Show the math/ })).not.toBeInTheDocument();
    expect(within(openAside('Set it up at work')).queryByRole('button', { name: /^Show the math/ })).not.toBeInTheDocument();
  });

  it("switches In 10 years to today's dollars and back from Assumptions, a display preference only", async () => {
    const user = userEvent.setup();
    render(<PaycheckPage />);
    await user.click(within(openAside('Assumptions')).getByRole('button', { name: 'Future dollars' }));
    expect(usePreferencesStore.getState().displayMode).toBe('today');
    expect(screen.getByRole('button', { name: "Today's dollars" })).toHaveAccessibleDescription('Switches In 10 years to future dollars');
    // 3% a year over ten years: $618,683.49 / 1.03^10 = $460,358.62.
    expect(step('In 10 years')).toHaveTextContent('+$316,087');
    expect(step('In 10 years')).toHaveTextContent('$460,359');
    expect(store.getState().results?.trace.projection.plan.tenYear).toBeCloseTo(618683.49, 1);
    await user.click(screen.getByRole('button', { name: "Today's dollars" }));
    expect(step('In 10 years')).toHaveTextContent('+$424,794');
  });

  it('Spending: bills a month, and fun a month on one slider with two thumbs that write the range', async () => {
    const user = userEvent.setup();
    render(<PaycheckPage />);
    const spending = step('Spending');
    expect(within(spending).getAllByRole('slider').map((s) => s.getAttribute('aria-label'))).toEqual([
      'Bills a month',
      'Fun at least',
      'Fun at most',
    ]);
    expect(within(spending).getByRole('group', { name: 'Fun a month' })).toHaveTextContent('$300 - $600');
    within(spending).getByRole('slider', { name: 'Fun at most' }).focus();
    await user.keyboard('{ArrowRight}{ArrowRight}');
    expect(profile().spending).toMatchObject({ funMoneyMin: 300, funMoneyMax: 620 });
    within(spending).getByRole('slider', { name: 'Fun at least' }).focus();
    await user.keyboard('{ArrowLeft}');
    expect(profile().spending).toMatchObject({ funMoneyMin: 290, funMoneyMax: 620 });
    expect(within(spending).getByRole('group', { name: 'Fun a month' })).toHaveTextContent('$290 - $620');
  });

  it('has no Copy button', () => {
    render(<PaycheckPage />);
    expect(screen.queryByRole('button', { name: /copy/i })).not.toBeInTheDocument();
  });

  it('Set it up at work: automatic transfers or a split direct deposit, with no 401(k) or HSA line', async () => {
    const user = userEvent.setup();
    render(<PaycheckPage />);
    const setup = openAside('Set it up at work');
    expect(within(within(setup).getByRole('group', { name: 'Way to set it up' })).getAllByRole('button').map((b) => b.textContent)).toEqual([
      'Automatic transfers',
      'Split direct deposit',
    ]);
    expect(within(setup).getByRole('button', { name: 'Automatic transfers' })).toHaveAttribute('aria-pressed', 'true');
    const lines = () => within(within(setup).getByRole('list')).getAllByRole('listitem').map((li) => li.textContent);
    expect(lines()).toEqual(['Roth IRA$288 a paycheck']);
    await user.click(within(setup).getByRole('button', { name: 'Split direct deposit' }));
    expect(within(setup).getByRole('list', { name: 'Split direct deposit' })).toBeInTheDocument();
    expect(lines()).toEqual(['Roth IRA$288 or 11.31%', 'Checkingthe rest']);
    expect(setup).not.toHaveTextContent(/401\(k\)|HSA|Basic|Advanced/);
    expect(within(setup).queryByRole('button', { name: /copy/i })).not.toBeInTheDocument();
  });
});

describe('editing', () => {
  beforeEach(() => seed());

  it('opens the 401(k) row; "You put in" writes the profile and changes the plan', async () => {
    const user = userEvent.setup();
    render(<PaycheckPage />);
    const accounts = step('What you have');
    await user.click(within(accounts).getByRole('button', { name: /^401\(k\)/ }));
    const row = within(accounts).getByRole('region', { name: '401(k)' });
    expect(within(row).getAllByRole('slider').map((s) => [s.getAttribute('aria-label'), s.getAttribute('aria-valuenow')])).toEqual([
      ['Match rate', '50'],
      ['Matched up to', '6'],
      ['You put in', '4'],
    ]);
    expect(within(row).queryByRole('button', { name: 'Traditional' })).not.toBeInTheDocument();

    const box = within(row).getByRole('textbox', { name: 'You put in' });
    await user.clear(box);
    await user.type(box, '6{Enter}');
    expect(profile().workplace.contributionPercent).toBe(0.06);
    await settle();
    // At 6% the match is full: no match line, and the 401(k) match row is Full.
    const plan = within(step('Each paycheck')).getAllByRole('listitem').map(visibleText);
    expect(plan[0]).toBe('HSA$169');
    expect(visibleText(step('In order'))).toContain('Full401(k) match');

    // More: the type chips and the after-tax toggle; Split shows the Roth part, still at most three sliders.
    await user.click(within(row).getByRole('button', { name: 'More' }));
    expect(within(row).queryByRole('slider')).not.toBeInTheDocument();
    expect(within(row).getByRole('button', { name: 'Traditional' })).toHaveAttribute('aria-pressed', 'true');
    expect(within(row).getByRole('button', { name: 'After-tax contributions' })).toBeInTheDocument();
    await user.click(within(row).getByRole('button', { name: 'Split' }));
    expect(profile().workplace.contributionType).toBe('split');
    expect(within(row).getAllByRole('slider').map((s) => s.getAttribute('aria-label'))).toEqual(['Roth part']);
    await user.click(within(row).getByRole('button', { name: 'Back' }));
    expect(within(row).getAllByRole('slider')).toHaveLength(3);

    await user.click(within(row).getByRole('button', { name: 'Done' }));
    expect(within(accounts).queryByRole('region', { name: '401(k)' })).not.toBeInTheDocument();
  });

  it('opens one row at a time', async () => {
    const user = userEvent.setup();
    render(<PaycheckPage />);
    const accounts = step('What you have');
    await user.click(within(accounts).getByRole('button', { name: /^HSA/ }));
    expect(within(accounts).getByRole('region', { name: 'HSA' })).toHaveTextContent('Invested');
    await user.click(within(accounts).getByRole('button', { name: /^Emergency fund/ }));
    expect(within(accounts).queryByRole('region', { name: 'HSA' })).not.toBeInTheDocument();
    const fund = within(accounts).getByRole('region', { name: 'Emergency fund' });
    expect(within(fund).getAllByRole('slider').map((s) => s.getAttribute('aria-label'))).toEqual(['Balance', 'Months of bills', 'APY']);
    // A typed fund can be removed: it goes to $0.
    await user.click(within(fund).getByRole('button', { name: 'Remove Emergency fund' }));
    expect(profile().cash.emergencyFundBalance).toBe(0);
    expect(within(accounts).queryByRole('button', { name: /^Emergency fund/ })).not.toBeInTheDocument();
  });

  it('adds a debt, edits it, and removes it', async () => {
    const user = userEvent.setup();
    render(<PaycheckPage />);
    const accounts = step('What you have');
    await user.click(within(accounts).getByRole('button', { name: '+ Add account' }));
    const chooser = within(accounts).getByRole('group', { name: 'Add account' });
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
    const accounts = step('What you have');
    await user.click(within(accounts).getByRole('button', { name: /^HSA/ }));
    await user.click(within(accounts).getByRole('button', { name: 'Remove HSA' }));
    expect(profile().hsa.eligible).toBe(false);
    await user.click(within(accounts).getByRole('button', { name: '+ Add account' }));
    await user.click(within(accounts).getByRole('button', { name: 'HSA' }));
    expect(profile().hsa.eligible).toBe(true);
    expect(within(accounts).getByRole('region', { name: 'HSA' })).toBeInTheDocument();
  });

  it('pay frequency and age write through from Your paycheck', async () => {
    const user = userEvent.setup();
    render(<PaycheckPage />);
    const pay = step('Your paycheck');
    await user.click(within(pay).getByRole('button', { name: 'Weekly' }));
    expect(profile().income.frequency).toBe('weekly');
    expect(within(pay).getByRole('button', { name: 'Weekly' })).toHaveAttribute('aria-pressed', 'true');
    const age = within(pay).getByRole('textbox', { name: 'Age' });
    await user.clear(age);
    await user.type(age, '41{Enter}');
    expect(profile().person.age).toBe(41);
  });

  it('the bonus stays in the profile but is not on the page', () => {
    seed([{ path: 'income.hasBonus', value: true }, { path: 'income.bonusAmount', value: 5000 }]);
    render(<PaycheckPage />);
    expect(profile().income.hasBonus).toBe(true);
    expect(screen.queryByRole('button', { name: /bonus/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('group', { name: 'Bonus' })).not.toBeInTheDocument();
  });

  it('Assumptions: tax status, state, risk tolerance, goal and the bracket write through', async () => {
    const user = userEvent.setup();
    render(<PaycheckPage />);
    const assumptions = openAside('Assumptions');
    await user.click(within(assumptions).getByRole('button', { name: 'Married filing jointly' }));
    expect(profile().person.filingStatus).toBe('marriedJoint');
    await user.selectOptions(within(assumptions).getByRole('combobox', { name: 'State you live in' }), 'TX');
    expect(profile().person.state).toBe('TX');
    await user.click(within(assumptions).getByRole('button', { name: /^Optimizer/ }));
    expect(profile().assumptions.paycheck.riskTolerance).toBe('optimizer');
    expect(within(assumptions).getByRole('combobox', { name: 'Expected tax bracket in retirement' })).toBeInTheDocument();
    expect(within(assumptions).queryByRole('slider', { name: 'Age' })).not.toBeInTheDocument();
  });
});

describe('other states', () => {
  it('bills above take-home: the wire says so and there is nothing to place', () => {
    seed([{ path: 'spending.necessaryMonthly', value: 6000 }]);
    render(<PaycheckPage />);
    expect(screen.getByText('$2,550 - $2,769 - $138 = -$358, $0 to place')).toBeInTheDocument();
    expect(step('Each paycheck')).toHaveTextContent('Nothing to place.');
    // The what-ifs stay: this plan and today's split come out the same.
    expect(within(step('In 10 years')).getAllByRole('img').map((img) => img.getAttribute('aria-label'))).toEqual([
      'Today $173,534',
      'This plan $173,534',
    ]);
  });

  it('take-home above gross: the step says so and the answer gives way to one line', async () => {
    seed([{ path: 'income.netPerPaycheck', value: 5000 }]);
    render(<PaycheckPage />);
    expect(within(step('Your paycheck')).getByRole('alert')).toHaveTextContent('Take-home pay is above gross pay');
    expect(queryStep('In order')).not.toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent('Set take-home at or below pay before tax to see the plan.');
  });

  it('fun at least above fun at most: step 2 says so, then fixing it brings the plan back', async () => {
    const user = userEvent.setup();
    seed([{ path: 'spending.funMoneyMin', value: 900 }]);
    render(<PaycheckPage />);
    expect(within(step('Spending')).getByRole('alert')).toHaveTextContent('The minimum is above the maximum');
    expect(screen.getByRole('status')).toHaveTextContent('Set fun at least at or below fun at most to see the plan.');
    // A drag cannot set the low end above the high one; one keypress on either thumb sorts the stored pair.
    within(step('Spending')).getByRole('slider', { name: 'Fun at least' }).focus();
    await user.keyboard('{ArrowLeft}');
    expect(profile().spending.funMoneyMin).toBeLessThanOrEqual(profile().spending.funMoneyMax);
    await waitFor(() => expect(step('Each paycheck')).toBeInTheDocument());
  });

  it('no 401(k): no 401(k) row, and its steps say None', () => {
    seed([{ path: 'workplace.has401k', value: false }]);
    render(<PaycheckPage />);
    expect(within(step('What you have')).queryByRole('button', { name: /^401\(k\)/ })).not.toBeInTheDocument();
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
    expect(within(step('What you have')).getAllByRole('button', { expanded: false }).map((b) => b.textContent)).toEqual([
      'Emergency fund$9,000, 3 months',
      '+ Add account',
    ]);
    const plan = within(step('Each paycheck')).getAllByRole('listitem').map(visibleText);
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
