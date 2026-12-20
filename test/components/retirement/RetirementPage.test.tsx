/**
 * The retirement page (app/(site)/tools/retirement-calculator) as a guided
 * flow: stages read from the shared profile, the run store's result and its
 * trace (the worker runner's in-thread fallback in jsdom). A new visitor
 * starts at Goal and reveals the rest with Next and the "+ name" buttons; a
 * visitor with saved answers sees everything. Seeded with the drawing's
 * example (the default profile, age 30, $1,220 a month), the figures on
 * screen are the formatter's for that trace; edits write through to the
 * profile; a failing input rule replaces the answer with one line.
 */

import React from 'react';
import { renderToString } from 'react-dom/server';
import { act, cleanup, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ThemeProvider } from '@/contexts/ThemeContext';
import RetirementPage, { metadata } from '@/app/(site)/tools/retirement-calculator/page';
import MethodologyPage from '@/app/(site)/tools/retirement-calculator/methodology/page';
import ResultStep from '@/app/(site)/tools/retirement-calculator/components/ResultStep';
import {
  atRetirementLines,
  gapLabel,
  needHaveBars,
  planWireLabel,
  resultLines,
  retirementLines,
  saveMoreOptions,
  todayLines,
  yearLines,
  type TraceLine,
} from '@/lib/calculators/retirement/traceLines';
import type { Write } from '@/lib/fields/types';
import { usePreferencesStore } from '@/lib/store/preferencesStore';
import { useProfileStore } from '@/lib/store/profileStore';
import { useRetirementStore } from '@/lib/store/retirementStore';
import { clearBrowserState, resetProfileStore } from '@/test/utils/stores';

const store = useRetirementStore;
const profile = () => useProfileStore.getState().profile;
const trace = () => {
  const t = store.getState().results?.trace;
  if (!t) throw new Error('no run yet');
  return t;
};
const step = (title: string) => screen.getByRole('listitem', { name: new RegExp(title) });
const queryStep = (title: string) => screen.queryByRole('listitem', { name: new RegExp(title) });

/** An off-flow card (FlowAside) by its title, opened. */
function openAside(title: string): HTMLElement {
  const card = screen.getByRole('region', { name: title });
  const toggle = within(card).getByRole('button', { name: title });
  if (toggle.getAttribute('aria-expanded') !== 'true') act(() => toggle.click());
  return card;
}

/** A math line as MathLines prints it. */
const lineText = (line: TraceLine): string => {
  if (typeof line === 'string') return line;
  if ('heading' in line) return line.heading;
  if ('note' in line) return line.note;
  return `${line.expression}${line.equals === false ? ' ' : ' = '}${line.result}${line.after ? ` ${line.after}` : ''}`;
};

/** An element's text without its closed peeks (their lines are in the DOM, hidden) and their "i" buttons. */
function visibleText(element: HTMLElement): string {
  const copy = element.cloneNode(true) as HTMLElement;
  copy.querySelectorAll('[role="dialog"][hidden], button[aria-label^="Show the math"]').forEach((node) => node.remove());
  return copy.textContent ?? '';
}

// The drawing counts Social Security, as a visitor who added it does.
const EXAMPLE: Write[] = [
  { path: 'person.age', value: 30 },
  { path: 'investing.monthlyContribution', value: 1220 },
  { path: 'retirementIncome.includeSocialSecurity', value: true },
];

function seed(extra: Write[] = []) {
  useProfileStore.getState().setValues([...EXAMPLE, ...extra]);
}

/** Waits for the run under way (the debounce, then the in-thread Monte Carlo batch). */
async function settle() {
  await act(async () => {
    await store.getState().flush();
  });
}

/** Renders the page and waits for its first results. */
async function renderPage() {
  render(<RetirementPage />, { wrapper: ThemeProvider });
  await settle();
  // The result step, and Save more or less once open, each print a count.
  return screen.findAllByText(/ of 1,000$/, {}, { timeout: 30000 });
}

let consoleError: ReturnType<typeof vi.spyOn>;

beforeEach(() => {
  clearBrowserState();
  resetProfileStore();
  store.getState().reset();
  usePreferencesStore.getState().setDisplayMode('today');
  usePreferencesStore.setState({ guide: {} });
  consoleError = vi.spyOn(console, 'error').mockImplementation(() => {});
});

afterEach(() => {
  cleanup();
  consoleError.mockRestore();
  vi.restoreAllMocks();
});

describe('page shell', () => {
  it("sets the retirement color on its root, so the highlight inside is that calculator's", () => {
    resetProfileStore({ hydrated: false });
    const html = renderToString(<RetirementPage />);
    expect(html.startsWith('<div data-calculator="retirement" class="contents">')).toBe(true);
  });

  it('takes its title and description from the registry', () => {
    expect(metadata.title).toBe('Retirement Calculator');
  });

  it('renders the Goal stage alone on the server, with Next', () => {
    resetProfileStore({ hydrated: false });
    const html = renderToString(<RetirementPage />);
    expect(html).toContain('Can I retire at 65?');
    expect(html).toContain('Goal');
    expect(html).toContain('Next');
    expect(html).not.toContain('About you');
    expect(html).not.toContain('Does it last');
  });

  it('says it is running before the first result lands', () => {
    seed();
    render(<RetirementPage />, { wrapper: ThemeProvider });
    expect(screen.getByRole('status')).toHaveTextContent('Running the plan');
    expect(queryStep('Does it last')).not.toBeInTheDocument();
  });
});

describe('a first visit', () => {
  const headings = () =>
    within(screen.getByRole('list', { name: 'Retirement steps' }))
      .getAllByRole('heading', { level: 3 })
      .map((h) => h.textContent);

  it('starts at Goal, and each Next reveals the next stage and moves focus to its title', async () => {
    const user = userEvent.setup();
    render(<RetirementPage />, { wrapper: ThemeProvider });
    await settle();
    expect(headings()).toEqual(['1Goal']);
    expect(usePreferencesStore.getState().guide.retirement).toEqual({ reached: 1, open: 0 });
    await user.click(screen.getByRole('button', { name: 'Next' }));
    expect(headings()).toEqual(['1Goal', '2About you']);
    expect(document.activeElement).toBe(screen.getByRole('heading', { name: 'About you' }));
    expect(step('About you').className).toContain('panel-open');
    expect(within(step('Goal')).queryByRole('button', { name: 'Next' })).not.toBeInTheDocument();
    const saving = within(step('About you')).getByRole('textbox', { name: 'Each month' });
    const savingShown = (saving as HTMLInputElement).value;
    await user.click(screen.getByRole('button', { name: 'Next' }));
    expect(headings()).toEqual(['1Goal', '2About you', '3What you have']);
    // A first pass: the example accounts leave the shared profile and the stage asks for the visitor's own.
    const have = step('What you have');
    expect(profile().portfolio.accounts).toEqual([]);
    expect(profile().workplace.has401k).toBe(false);
    // Each month was answered above, so it keeps the figure the visitor saw.
    expect(saving).toHaveValue(savingShown);
    expect(within(have).queryAllByRole('textbox')).toEqual([]);
    expect(within(within(have).getByRole('group', { name: 'Add account' })).getAllByRole('button').map((b) => b.textContent)).toEqual([
      '401(k) or similar',
      'Roth 401(k)',
      'Traditional IRA',
      'Roth IRA',
      'HSA',
      'Brokerage (taxable)',
    ]);
    expect(within(have).queryByRole('button', { name: 'Next' })).not.toBeInTheDocument();
    await user.click(within(have).getByRole('button', { name: '401(k) or similar' }));
    expect(within(have).getByRole('textbox', { name: 'Balance, 401(k) or similar' })).toHaveValue('0');
    await user.click(within(have).getByRole('button', { name: 'No more accounts' }));
    expect(within(have).queryByRole('group', { name: 'Add account' })).not.toBeInTheDocument();
    await user.click(within(have).getByRole('button', { name: 'Next' }));
    await screen.findAllByText(/ of 1,000$/, {}, { timeout: 30000 });
    await waitFor(() => expect(store.getState().pending).toBe(false), { timeout: 30000 });
    await settle();
    expect(headings()).toEqual(['1Goal', '2About you', '3What you have', '4At 65', '5Does it last to 90?']);
    expect(document.activeElement).toBe(screen.getByRole('heading', { name: 'At 65' }));
    expect(screen.queryByRole('button', { name: 'Next' })).not.toBeInTheDocument();
    // The default profile's figures with the example $25,000 gone and a $0 401(k) in its place.
    expect(within(step('At 65')).getAllByRole('img').map((img) => img.getAttribute('aria-label'))).toEqual([
      'Need $1,025,000',
      'Have $1,582,321',
    ]);
    // A new profile leaves Social Security out until the visitor adds it.
    expect(profile().retirementIncome.includeSocialSecurity).toBe(false);
    expect(visibleText(step('Does it last'))).toContain('844 of 1,000');

    // Assumptions sits off the flow below it, closed.
    const assumptions = screen.getByRole('region', { name: 'Assumptions' });
    expect(assumptions.closest('ol')).toBeNull();
    expect(within(assumptions).getByRole('button', { name: 'Assumptions' })).toHaveAttribute('aria-expanded', 'false');
    for (const name of ['Year by year', 'Save more or less', 'Social Security and healthcare']) {
      await user.click(screen.getByRole('button', { name: `+ ${name}` }));
      expect(document.activeElement).toBe(screen.getByRole('heading', { name }));
    }
    expect(headings()).toHaveLength(8);
    expect(screen.queryByRole('button', { name: /^\+ (In 10|Set it|Assumptions|Year|Save|Social)/ })).not.toBeInTheDocument();
    // Adding the Social Security what-if put it into the plan.
    await settle();
    expect(profile().retirementIncome.includeSocialSecurity).toBe(true);
    expect(visibleText(step('Does it last'))).toContain('1,000 of 1,000');
    expect(usePreferencesStore.getState().guide.retirement).toEqual({ reached: 4, open: 3 });
  });

  it('a guide stored when Assumptions was the fourth what-if reads as the three open', async () => {
    usePreferencesStore.getState().setGuide('retirement', { reached: 4, open: 4 });
    seed();
    await renderPage();
    expect(headings()).toHaveLength(8);
    expect(headings()[7]).toBe('+3Social Security and healthcare');
    expect(screen.getByRole('region', { name: 'Assumptions' })).toBeInTheDocument();
  });

  it('a stored guide state is where the next visit starts', async () => {
    usePreferencesStore.getState().setGuide('retirement', { reached: 2, open: 0 });
    seed();
    render(<RetirementPage />, { wrapper: ThemeProvider });
    await settle();
    expect(headings()).toEqual(['1Goal', '2About you']);
    expect(within(step('About you')).getByRole('button', { name: 'Next' })).toBeInTheDocument();
  });
});

describe('the drawing example', () => {
  beforeEach(() => seed());

  it('saved answers and no guide state: every stage, the wires and the drawing figures', async () => {
    await renderPage();
    expect(usePreferencesStore.getState().guide.retirement).toEqual({ reached: 4, open: 3 });
    expect(screen.getByRole('heading', { level: 1, name: 'Can I retire at 65?' })).toBeInTheDocument();
    expect(screen.queryByRole('group', { name: 'Settings' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Next' })).not.toBeInTheDocument();
    expect(
      within(screen.getByRole('list', { name: 'Retirement steps' }))
        .getAllByRole('heading', { level: 3 })
        .map((h) => h.textContent)
    ).toEqual([
      '1Goal',
      '2About you',
      '3What you have',
      '4At 65',
      '5Does it last to 90?',
      '+1Year by year',
      '+2Save more or less',
      '+3Social Security and healthcare',
    ]);
    for (const wire of [
      '35 years saving, 25 years spending',
      '$1,220 a month',
      '$25,000 + $1,220 a month',
      '$42,164 over',
      '$3,188 a month for 25 years',
    ]) {
      expect(screen.getByText(wire)).toBeInTheDocument();
    }
    expect(gapLabel(trace(), 'today')).toBe('$42,164 over');
    expect(planWireLabel(trace(), 'today')).toBe('$3,188 a month for 25 years');

    const goal = step('Goal');
    expect(within(goal).getByRole('textbox', { name: 'Retire at' })).toHaveValue('65');
    expect(within(goal).getByRole('textbox', { name: 'Your age now' })).toHaveValue('30');
    expect(within(goal).getByRole('textbox', { name: 'Spend a year' })).toHaveValue('$41,000');
    const about = step('About you');
    expect(within(about).getByRole('textbox', { name: 'Each month' })).toHaveValue('$1,220');
    expect(within(about).getByRole('textbox', { name: 'Pay a year' })).toHaveValue('$104,000');
    expect(within(within(about).getByRole('group', { name: 'Tax status' })).getByRole('button', { pressed: true })).toHaveTextContent('Single');
    const saved = within(step('What you have')).getByRole('region', { name: 'Saved' });
    expect(within(saved).getByRole('textbox', { name: 'Balance, 401(k) or similar' })).toBeInTheDocument();
    expect(saved).toHaveTextContent('$8,775 in holdings');
    // A visitor with saved answers keeps their accounts: the add chips wait behind "+ Add account".
    expect(within(saved).queryByRole('group', { name: 'Add account' })).not.toBeInTheDocument();
    expect(within(saved).queryByRole('button', { name: 'No more accounts' })).not.toBeInTheDocument();
    expect(within(step('Year by year')).queryByRole('slider')).not.toBeInTheDocument();
    const planTo = within(step('Year by year')).getByRole('group', { name: 'Plan to age' });
    expect(within(planTo).getAllByRole('button').map((b) => b.textContent)).toEqual(['85', '90', '95', '100']);
    expect(within(planTo).getByRole('button', { pressed: true })).toHaveTextContent('90');
    const income = step('Social Security and healthcare');
    expect(within(income).getAllByRole('button', { expanded: false, name: (name) => !name.startsWith('Show the math') }).map((b) => b.textContent)).toEqual([
      'Social Security$40,359 a year from 67',
      'Healthcareestimated from age',
    ]);

    const at = step('At 65');
    expect(visibleText(at)).toContain('draws 3.8% a year');
    expect(within(at).getAllByRole('img').map((img) => img.getAttribute('aria-label'))).toEqual(
      needHaveBars(trace(), 'today').map((bar) => `${bar.label} ${bar.value}`)
    );
    expect(within(at).getAllByRole('img').map((img) => img.getAttribute('aria-label'))).toEqual([
      'Need $1,025,000',
      'Have $1,067,164',
    ]);

    const result = step('Does it last');
    expect(result).toHaveAttribute('data-variant', 'result');
    expect(visibleText(result)).toContain('998 of 1,000runs still have money at 9099.8%');
    const whatIf = within(result).getByRole('region', { name: 'What if' });
    expect(within(whatIf).getAllByRole('listitem').map(visibleText)).toEqual([
      'Retire at 58, save $500 more88.3%',
      'Spend $2,888 a month99.9%',
    ]);

    const years = step('Year by year');
    expect(within(years).getByRole('img')).toHaveAccessibleName(
      "Balance by age in today's dollars: $25,000 at 30; 65: stop saving, $1,067,164; 67: Social Security starts; 90: $1,064,710 left"
    );
    expect(within(years).getAllByRole('listitem').map((li) => li.textContent)).toEqual([
      '165: stop saving, $1,067,164',
      '267: Social Security starts',
      '390: $1,064,710 left',
    ]);
    expect(within(openAside('Assumptions')).getByRole('link', { name: 'How it is computed' })).toHaveAttribute(
      'href',
      '/tools/retirement-calculator/methodology'
    );
  });

  it('carries no advice sentences, no tones and no scenario count', async () => {
    await renderPage();
    const page = document.body.textContent ?? '';
    for (const advice of ['risky', 'Consider', 'Scenarios Analyzed', 'High Risk', 'chance of running out']) {
      expect(page).not.toContain(advice);
    }
  });

  it('opens the peeks with the trace lines', async () => {
    const user = userEvent.setup();
    await renderPage();
    await user.click(screen.getByRole('button', { name: 'Show the math for 998 of 1,000' }));
    expect(screen.getByRole('dialog', { name: 'Show the math for 998 of 1,000' })).toHaveTextContent('998 / 1,000 = 99.8%');
    await user.click(screen.getByRole('button', { name: 'Show the math for the draw rate' }));
    expect(screen.getByRole('dialog', { name: 'Show the math for the draw rate' })).toHaveTextContent(
      '41,000 x 1.03^35 = 115,368 a year at 65'
    );
    await user.click(screen.getByRole('button', { name: 'Show the math for Retire at 58, save $500 more' }));
    expect(screen.getByRole('dialog', { name: 'Show the math for Retire at 58, save $500 more' })).toHaveTextContent('need at 58');
  });

  it("has no Show math switch: each step's math opens from the i beside its title", async () => {
    const user = userEvent.setup();
    await renderPage();
    expect(screen.queryByRole('switch', { name: 'Show math' })).not.toBeInTheDocument();
    const peek = async (title: string) => {
      const named = (name: string) => name.startsWith(`Show the math for ${title}`);
      await user.click(within(step(title)).getByRole('button', { name: named }));
      return screen.getByRole('dialog', { name: named });
    };
    const t = trace();
    expect(await peek('About you')).toHaveTextContent(lineText(todayLines(t)[0]));
    expect(await peek('Goal')).toHaveTextContent(retirementLines(t).map(lineText).join(''));
    expect(await peek('Social Security and healthcare')).toHaveTextContent('40,359 x 124% = 50,045 claimed at 70');
    expect(await peek('At 65')).toHaveTextContent(lineText(atRetirementLines(t, 'today')[2]));
    const result = await peek('Does it last');
    expect(result).toHaveTextContent(lineText(resultLines(t, 'today')[0]));
    expect(result).toHaveTextContent('Spend $2,888 a month');
    expect(await peek('Year by year')).toHaveTextContent(lineText(yearLines(t, 'today')[2]));
    // The year table: closed by default, a row per age when opened, closed again.
    const years = within(step('Year by year'));
    expect(years.queryAllByRole('row')).toHaveLength(0);
    const toggle = years.getByRole('button', { name: 'All years' });
    expect(toggle).toHaveAttribute('aria-expanded', 'false');
    await user.click(toggle);
    expect(years.getAllByRole('row')).toHaveLength(62);
    expect(years.getByRole('button', { name: 'Hide years' })).toHaveAttribute('aria-expanded', 'true');
    await user.click(years.getByRole('button', { name: 'Hide years' }));
    expect(years.queryAllByRole('row')).toHaveLength(0);
    expect(years.getByRole('button', { name: 'All years' })).toHaveAttribute('aria-expanded', 'false');
  });

  it("switches to future dollars and back, a display preference only", async () => {
    const user = userEvent.setup();
    await renderPage();
    openAside('Assumptions');
    await user.click(screen.getByRole('button', { name: "Today's dollars" }));
    expect(usePreferencesStore.getState().displayMode).toBe('nominal');
    expect(screen.getByText('$118,644 over')).toBeInTheDocument();
    expect(screen.getByText('$8,972 a month for 25 years')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Future dollars' }));
    expect(screen.getByText('$42,164 over')).toBeInTheDocument();
  });

  it('has no Copy button', async () => {
    await renderPage();
    expect(screen.queryByRole('button', { name: /copy/i })).not.toBeInTheDocument();
  });

  it('save more or less: a chip per rerun with its share, the picked one shown, the plan again on a second tap', async () => {
    const user = userEvent.setup();
    await renderPage();
    const more = step('Save more or less');
    const chips = within(more).getByRole('group', { name: 'Save more or less a month' });
    expect(within(chips).getAllByRole('button').map((b) => b.textContent)).toEqual(
      saveMoreOptions(trace(), 'today').slice(1).map((o) => o.chip)
    );
    expect(within(chips).getAllByRole('button').map((b) => b.textContent)).toEqual([
      '-$1,000: 0.1%',
      '-$500: 81.8%',
      '+$100: 99.9%',
      '+$200: 99.9%',
      '+$500: 100%',
      '+$1,000: 100%',
    ]);
    // Nothing picked: the plan, as stages 4 and 5 show it.
    expect(within(more).getByRole('textbox', { name: 'Each month' })).toHaveValue('$1,220');
    expect(visibleText(more)).toContain('998 of 1,000');
    await user.click(within(chips).getByRole('button', { name: '-$500: 81.8%' }));
    expect(within(chips).getByRole('button', { name: '-$500: 81.8%' })).toHaveAttribute('aria-pressed', 'true');
    expect(within(more).getByRole('textbox', { name: 'Each month' })).toHaveValue('$720');
    expect(within(more).getAllByRole('img').map((img) => img.getAttribute('aria-label'))).toEqual(
      saveMoreOptions(trace(), 'today')[2].bars.map((bar) => `${bar.label} ${bar.value}`)
    );
    expect(visibleText(more)).toContain('818 of 1,000');
    await user.click(within(chips).getByRole('button', { name: '-$500: 81.8%' }));
    expect(within(more).getByRole('textbox', { name: 'Each month' })).toHaveValue('$1,220');
    // Moving Each month makes it the plan's saving.
    await user.click(within(chips).getByRole('button', { name: '+$500: 100%' }));
    const box = within(more).getByRole('textbox', { name: 'Each month' });
    await user.clear(box);
    await user.type(box, '1500{Enter}');
    expect(profile().investing.monthlyContribution).toBe(1500);
    expect(within(chips).queryByRole('button', { pressed: true })).not.toBeInTheDocument();
  });

  it('save more or less, its math: the picked run\'s saving, have and runs', async () => {
    const user = userEvent.setup();
    await renderPage();
    const more = step('Save more or less');
    await user.click(within(more).getByRole('button', { name: '+$1,000: 100%' }));
    await user.click(within(more).getByRole('button', { name: 'Show the math for Save more or less' }));
    const math = screen.getByRole('dialog', { name: 'Show the math for Save more or less' });
    expect(math).toHaveTextContent('2,220 x 12 = 26,640 saved a year');
    expect(math).toHaveTextContent('1,000 / 1,000 = 100%');
  });

  it('marks a re-run as updating and keeps the last results on screen', async () => {
    const user = userEvent.setup();
    await renderPage();
    const box = within(step('Goal')).getByRole('textbox', { name: 'Spend a year' });
    await user.clear(box);
    await user.type(box, '50000{Enter}');
    expect(store.getState().pending).toBe(true);
    expect(within(step('Does it last')).getByRole('status')).toHaveTextContent('updating');
    expect(visibleText(step('Does it last'))).toContain('998 of 1,000');
    await settle();
    expect(store.getState().pending).toBe(false);
    expect(within(step('Does it last')).getByRole('status')).toHaveTextContent('');
    expect(visibleText(step('Does it last'))).not.toContain('998 of 1,000');
  });
});

describe('editing', () => {
  beforeEach(() => seed());

  it('What you have: balances, a holdings-valued account, add and remove', async () => {
    const user = userEvent.setup();
    await renderPage();
    const saved = within(step('What you have')).getByRole('region', { name: 'Saved' });
    expect(saved).toHaveTextContent('$8,775 in holdings');
    const balance = within(saved).getByRole('textbox', { name: 'Balance, 401(k) or similar' });
    await user.clear(balance);
    await user.type(balance, '30000');
    await user.tab();
    expect(profile().portfolio.accounts.find((a) => a.id === 'acc-401k')?.balance).toBe(30000);
    await user.click(within(saved).getByRole('button', { name: '+ Add account' }));
    await user.click(within(saved).getByRole('button', { name: 'Roth IRA' }));
    expect(profile().portfolio.accounts.map((a) => a.kind)).toEqual(['401k', 'brokerage', 'roth-ira']);
    await user.click(within(saved).getByRole('button', { name: 'Remove Roth IRA' }));
    expect(profile().portfolio.accounts.map((a) => a.kind)).toEqual(['401k', 'brokerage']);
    await settle();
    expect(screen.getByText('$38,775 + $1,220 a month')).toBeInTheDocument();
  });

  it('age and tax status write through from Goal and About you', async () => {
    const user = userEvent.setup();
    await renderPage();
    const age = within(step('Goal')).getByRole('textbox', { name: 'Your age now' });
    await user.clear(age);
    await user.type(age, '35{Enter}');
    expect(profile().person.age).toBe(35);
    await user.click(within(step('About you')).getByRole('button', { name: 'Married filing jointly' }));
    expect(profile().person.filingStatus).toBe('marriedJoint');
  });

  it('monthly saving: back to Auto, then the once-a-year timing of an IRA part', async () => {
    const user = userEvent.setup();
    seed([
      { path: 'ira.roth', value: true },
      { path: 'ira.rothMonthly', value: 200 },
    ]);
    await renderPage();
    const today = step('About you');
    await user.click(within(today).getByRole('button', { name: 'Each month: back to Auto $1,740' }));
    expect(profile().investing.monthlyContribution).toBeNull();
    expect(within(today).getByRole('textbox', { name: 'Each month' })).toHaveValue('$1,740');
    await user.click(within(today).getByRole('button', { name: 'Timing' }));
    await user.click(within(within(today).getByRole('group', { name: 'Roth IRA' })).getByRole('button', { name: /^Once a year/ }));
    expect(profile().ira.rothTiming).toBe('yearStart');
    // A typed figure is Custom again.
    const box = within(today).getByRole('textbox', { name: 'Each month' });
    await user.clear(box);
    await user.type(box, '900{Enter}');
    expect(profile().investing.monthlyContribution).toBe(900);
    expect(within(today).queryByRole('button', { name: /^Timing/ })).not.toBeInTheDocument();
  });

  it('pay a year writes the gross per paycheck at the pay frequency', async () => {
    const user = userEvent.setup();
    await renderPage();
    const box = within(step('About you')).getByRole('textbox', { name: 'Pay a year' });
    await user.clear(box);
    await user.type(box, '130000{Enter}');
    expect(profile().income.grossPerPaycheck).toBe(5000);
  });

  it('Social Security: claiming age chips, its own figure and back to Auto', async () => {
    const user = userEvent.setup();
    await renderPage();
    const income = step('Social Security and healthcare');
    await user.click(within(income).getByRole('button', { name: /^Social Security/ }));
    const row = within(income).getByRole('region', { name: 'Social Security' });
    const chips = within(row).getByRole('group', { name: 'Claiming age' });
    expect(within(chips).getAllByRole('button').map((b) => [b.textContent, b.getAttribute('aria-pressed')])).toEqual([
      ['62: $28,251', 'false'],
      ['67: $40,359', 'true'],
      ['70: $50,045', 'false'],
    ]);
    expect(row).toHaveTextContent('auto');
    await user.click(within(chips).getByRole('button', { name: '70: $50,045' }));
    expect(profile().retirementIncome.socialSecurityAge).toBe(70);
    const box = within(row).getByRole('textbox', { name: 'A year at 67' });
    expect(box).toHaveValue('$40,359');
    await user.clear(box);
    await user.type(box, '30000{Enter}');
    expect(profile().retirementIncome.socialSecurityBenefit).toBe(30000);
    await user.click(within(row).getByRole('button', { name: 'Social Security: back to Auto $40,359' }));
    expect(profile().retirementIncome.socialSecurityBenefit).toBeNull();
    await user.click(within(row).getByRole('button', { name: 'Done' }));
    expect(within(income).queryByRole('region', { name: 'Social Security' })).not.toBeInTheDocument();
  });

  it('Social Security left out: the row, the chart and the math say so, and Include puts it back', async () => {
    const user = userEvent.setup();
    seed([{ path: 'retirementIncome.includeSocialSecurity', value: false }]);
    await renderPage();
    const income = step('Social Security and healthcare');
    const include = within(income).getByRole('button', { name: 'Include Social Security' });
    expect(include).toHaveTextContent('Include');
    expect(include).toHaveAttribute('aria-pressed', 'false');
    expect(visibleText(income)).toContain('Social Securitynot included');
    expect(trace().socialSecurity.included).toBe(false);
    expect(visibleText(step('Does it last'))).toContain('272 of 1,000');
    expect(visibleText(step('Year by year'))).not.toContain('Social Security starts');
    await user.click(within(income).getByRole('button', { name: 'Show the math for Social Security and healthcare' }));
    const math = screen.getByRole('dialog', { name: 'Show the math for Social Security and healthcare' });
    expect(math).toHaveTextContent('Social Security, not included');
    expect(math).toHaveTextContent('the plan leaves it out, so it offsets no withdrawal');
    expect(math).not.toHaveTextContent('(this plan)');

    await user.click(include);
    await settle();
    expect(profile().retirementIncome.includeSocialSecurity).toBe(true);
    expect(include).toHaveAttribute('aria-pressed', 'true');
    expect(visibleText(income)).toContain('Social Security$40,359 a year from 67');
    expect(visibleText(step('Does it last'))).toContain('998 of 1,000');
    expect(visibleText(step('Year by year'))).toContain('67: Social Security starts');

    await user.click(include);
    await settle();
    expect(profile().retirementIncome.includeSocialSecurity).toBe(false);
    expect(visibleText(step('Does it last'))).toContain('272 of 1,000');
  });

  it('a saved claiming age off the list gets its note and no chip', async () => {
    const user = userEvent.setup();
    seed([{ path: 'retirementIncome.socialSecurityAge', value: 65 }]);
    await renderPage();
    const income = step('Social Security and healthcare');
    await user.click(within(income).getByRole('button', { name: /^Social Security/ }));
    const row = within(income).getByRole('region', { name: 'Social Security' });
    expect(row).toHaveTextContent('Saved age 65 is used until you pick one.');
    const claiming = within(row).getByRole('group', { name: 'Claiming age' });
    expect(within(claiming).queryByRole('button', { pressed: true })).not.toBeInTheDocument();
  });

  it('healthcare: its own yearly figure and back to the estimate', async () => {
    const user = userEvent.setup();
    await renderPage();
    const income = step('Social Security and healthcare');
    await user.click(within(income).getByRole('button', { name: /^Healthcare/ }));
    const row = within(income).getByRole('region', { name: 'Healthcare' });
    const box = within(row).getByRole('textbox', { name: 'A year' });
    expect(box).toHaveValue('$7,500');
    await user.clear(box);
    await user.type(box, '9000{Enter}');
    expect(profile().retirementIncome.annualHealthcareCost).toBe(9000);
    await settle();
    await user.click(within(row).getByRole('button', { name: 'Done' }));
    expect(within(income).getByRole('button', { name: /^Healthcare/ })).toHaveTextContent('$9,000 a year');
    await user.click(within(income).getByRole('button', { name: /^Healthcare/ }));
    await user.click(within(income).getByRole('button', { name: 'Healthcare: back to the estimate from age' }));
    expect(profile().retirementIncome.annualHealthcareCost).toBeNull();
  });

  it('the assumptions panel: the custom returns show only for Custom; the tax rate has its Auto', async () => {
    const user = userEvent.setup();
    await renderPage();
    const panel = openAside('Assumptions');
    expect(within(panel).getAllByRole('slider').map((s) => s.getAttribute('aria-label'))).toEqual([
      'Inflation',
      'Tax rate',
      'Healthcare',
    ]);
    await user.click(within(panel).getByRole('button', { name: 'Custom' }));
    expect(profile().assumptions.retirement.riskProfile).toBe('custom');
    expect(within(panel).getAllByRole('slider').map((s) => s.getAttribute('aria-label'))).toEqual([
      'Return saving',
      'Return retired',
      'Volatility',
      'Inflation',
      'Tax rate',
      'Healthcare',
    ]);
    const tax = within(panel).getByRole('textbox', { name: 'Tax rate' });
    await user.clear(tax);
    await user.type(tax, '15{Enter}');
    expect(profile().assumptions.retirement.effectiveTaxRate).toBe(0.15);
    await user.click(within(panel).getByRole('button', { name: 'Tax rate: back to auto' }));
    expect(profile().assumptions.retirement.effectiveTaxRate).toBeNull();
    await user.click(within(panel).getByRole('button', { name: 'Target-date fund' }));
    expect(profile().assumptions.retirement.riskProfile).toBe('tdf');
  });

  it('the state writes through from Assumptions', async () => {
    const user = userEvent.setup();
    await renderPage();
    await user.selectOptions(within(openAside('Assumptions')).getByRole('combobox', { name: 'State you live in' }), 'TX');
    expect(profile().person.state).toBe('TX');
  });

  it('a retirement age at or below the age: the message, and one line instead of the answer and the what-ifs', async () => {
    const user = userEvent.setup();
    await renderPage();
    const box = within(step('Goal')).getByRole('textbox', { name: 'Retire at' });
    await user.clear(box);
    await user.type(box, '30{Enter}');
    expect(within(step('Goal')).getByRole('alert')).toHaveTextContent('The retirement age needs to be above your current age.');
    expect(screen.getByRole('status')).toHaveTextContent('Set retire at above your age to see the plan.');
    expect(queryStep('Does it last')).not.toBeInTheDocument();
    expect(queryStep('Year by year')).not.toBeInTheDocument();
    // Assumptions stays off the flow, so a rule broken there can be fixed there.
    expect(screen.getByRole('region', { name: 'Assumptions' })).toBeInTheDocument();
    expect(screen.queryByText('35 years saving, 25 years spending')).not.toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Can I retire at 30?');
  });

  it('plan to age: a chip per age changes the plan, and ages at or below retire at are off', async () => {
    const user = userEvent.setup();
    await renderPage();
    const planTo = within(step('Year by year')).getByRole('group', { name: 'Plan to age' });
    expect(within(planTo).getByRole('button', { name: '85' })).toBeEnabled();
    await user.click(within(planTo).getByRole('button', { name: '95' }));
    await settle();
    expect(profile().person.lifeExpectancy).toBe(95);
    expect(trace().lifeExpectancy).toBe(95);
    expect(step('Does it last')).toHaveTextContent('Does it last to 95?');
    expect(within(planTo).getByRole('button', { pressed: true })).toHaveTextContent('95');
    act(() => useProfileStore.getState().setValues([{ path: 'person.retirementAge', value: 85 }]));
    await settle();
    expect(within(planTo).getByRole('button', { name: '85' })).toBeDisabled();
    expect(within(planTo).getByRole('button', { name: '90' })).toBeEnabled();
  });

  it('a saved plan-to age below the retirement age names its own rule, and a chip fixes it', async () => {
    const user = userEvent.setup();
    seed([{ path: 'person.lifeExpectancy', value: 60 }]);
    render(<RetirementPage />, { wrapper: ThemeProvider });
    await settle();
    // The chips stay, the saved age among them, with the message under them, so the rule can be fixed where it broke.
    const years = step('Year by year');
    const planTo = within(years).getByRole('group', { name: 'Plan to age' });
    expect(within(planTo).getAllByRole('button').map((b) => b.textContent)).toEqual(['60', '85', '90', '95', '100']);
    expect(within(planTo).getByRole('button', { name: '60' })).toHaveAttribute('aria-pressed', 'true');
    expect(within(planTo).getByRole('button', { name: '60' })).toBeDisabled();
    expect(within(years).getByRole('alert')).toHaveTextContent('Life expectancy needs to be at least your retirement age.');
    expect(within(years).queryByRole('img')).not.toBeInTheDocument();
    expect(within(step('Goal')).queryByRole('alert')).not.toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent('Set plan to age at or above retire at to see the plan.');
    await user.click(within(planTo).getByRole('button', { name: '90' }));
    await settle();
    expect(within(step('Year by year')).getByRole('img')).toBeInTheDocument();
  });
});

describe('a plan that runs out', () => {
  it('shows the shortfall, a low count and the age the money runs out', async () => {
    seed([
      { path: 'person.age', value: 45 },
      { path: 'person.retirementAge', value: 60 },
      { path: 'investing.monthlyContribution', value: 200 },
      { path: 'spending.targetRetirementIncome', value: 70000 },
    ]);
    await renderPage();
    const t = trace();
    expect(t.keyPoints.depletionAge).not.toBeNull();
    expect(screen.getByText(gapLabel(t, 'today'))).toBeInTheDocument();
    expect(gapLabel(t, 'today')).toMatch(/ short$/);
    expect(t.monteCarlo.successProbability).toBeLessThan(0.5);
    const keys = within(step('Year by year')).getAllByRole('listitem').map((li) => li.textContent ?? '');
    expect(keys.some((key) => key.endsWith(`${t.keyPoints.depletionAge}: money runs out`))).toBe(true);
  });
});

describe('the result step alone', () => {
  it('drops the What if block when there is no alternative', () => {
    render(
      <ol>
        <ResultStep
          title="Does it last to 90?"
          headline={{ count: '998 of 1,000', caption: 'runs still have money at 90', percent: '99.8%' }}
          scenarios={[]}
          headlineLines={[]}
          mathLines={[]}
          updating={false}
        />
      </ol>
    );
    expect(screen.queryByRole('region', { name: 'What if' })).not.toBeInTheDocument();
    expect(screen.getByText('998 of 1,000')).toBeInTheDocument();
  });
});

describe('the methodology page', () => {
  it('renders in the site shell with its formulas', () => {
    render(<MethodologyPage />);
    expect(screen.getByRole('heading', { level: 1, name: 'Retirement methodology' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 3, name: 'Monte Carlo Success Probability' })).toBeInTheDocument();
  });
});
