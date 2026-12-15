/**
 * The rebuilt retirement page (app/(site)/tools/retirement-calculator): eight
 * steps read from the shared profile, the run store's result and its trace
 * (the worker runner's in-thread fallback in jsdom). Seeded with the drawing's
 * example (the default profile, age 30, $1,220 a month), the figures on
 * screen are the formatter's for that trace; edits write through to the
 * profile; a failing input rule replaces steps 4 to 8 with one line.
 */

import React from 'react';
import { renderToString } from 'react-dom/server';
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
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
  resultText,
  retirementLines,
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

const EXAMPLE: Write[] = [
  { path: 'person.age', value: 30 },
  { path: 'investing.monthlyContribution', value: 1220 },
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
  return screen.findByText(/ of 1,000$/, {}, { timeout: 30000 });
}

let consoleError: ReturnType<typeof vi.spyOn>;

beforeEach(() => {
  clearBrowserState();
  resetProfileStore();
  store.getState().reset();
  usePreferencesStore.getState().setShowMath(false);
  usePreferencesStore.getState().setDisplayMode('today');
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

  it('renders steps 1 to 3 from the default profile on the server, with no results', () => {
    resetProfileStore({ hydrated: false });
    const html = renderToString(<RetirementPage />);
    expect(html).toContain('Can I retire at 65?');
    expect(html).toContain('Today');
    expect(html).toContain('Other income');
    expect(html).toContain('Loading results');
    expect(html).not.toContain('Does it last');
  });

  it('says it is running before the first result lands', () => {
    seed();
    render(<RetirementPage />, { wrapper: ThemeProvider });
    expect(screen.getByRole('status')).toHaveTextContent('Running the plan');
    expect(queryStep('Does it last')).not.toBeInTheDocument();
  });
});

describe('the drawing example', () => {
  beforeEach(() => seed());

  it('shows the eight steps, the wires and the drawing figures', async () => {
    await renderPage();
    expect(screen.getByRole('heading', { level: 1, name: 'Can I retire at 65?' })).toBeInTheDocument();
    const settings = screen.getByRole('group', { name: 'Settings' });
    expect(within(settings).getAllByRole('button').map((b) => b.textContent)).toEqual([
      'Age 30',
      'Single, CA',
      'Assumptions',
      "Today's dollars",
    ]);
    expect(
      within(screen.getByRole('list', { name: 'Retirement steps' }))
        .getAllByRole('heading', { level: 3 })
        .map((h) => h.textContent)
    ).toEqual([
      '1Today',
      '2Retirement',
      '3Other income',
      '4At 65',
      '5Does it last to 90?',
      '6Year by year',
      '7If I save more or less',
      '8How it is computed',
    ]);
    for (const wire of ['$25,000 + $1,220 a month', '35 years saving, 25 years spending', '$42,164 over', '$3,188 a month for 25 years']) {
      expect(screen.getByText(wire)).toBeInTheDocument();
    }
    expect(gapLabel(trace(), 'today')).toBe('$42,164 over');
    expect(planWireLabel(trace(), 'today')).toBe('$3,188 a month for 25 years');

    const today = step('Today');
    expect(within(today).getByRole('button', { name: /^Saved/ })).toHaveTextContent('Saved$25,000 in 2 accounts');
    expect(within(today).getByRole('textbox', { name: 'Each month' })).toHaveValue('$1,220');
    expect(within(today).getByRole('textbox', { name: 'Pay a year' })).toHaveValue('$104,000');
    const retirement = step('Retirement');
    expect(within(retirement).getByRole('textbox', { name: 'Retire at' })).toHaveValue('65');
    expect(within(retirement).getByRole('textbox', { name: 'Spend a year' })).toHaveValue('$41,000');
    expect(within(retirement).getByRole('textbox', { name: 'Plan to age' })).toHaveValue('90');
    const income = step('Other income');
    expect(within(income).getAllByRole('button', { expanded: false }).map((b) => b.textContent)).toEqual([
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
    expect(within(step('How it is computed')).getByRole('link', { name: 'Open' })).toHaveAttribute(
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

  it('with Show math on, shows each step its own lines and no peeks', async () => {
    const user = userEvent.setup();
    await renderPage();
    await user.click(screen.getByRole('switch', { name: 'Show math' }));
    expect(screen.queryAllByRole('button', { name: /^Show the math/ })).toHaveLength(0);
    const panel = (title: string) => within(step(title)).getByTestId('math-panel');
    const t = trace();
    expect(panel('Today')).toHaveTextContent(lineText(todayLines(t)[0]));
    expect(panel('Retirement')).toHaveTextContent(retirementLines(t).map(lineText).join(''));
    expect(panel('Other income')).toHaveTextContent('40,359 x 124% = 50,045 claimed at 70');
    expect(panel('At 65')).toHaveTextContent(lineText(atRetirementLines(t, 'today')[2]));
    expect(panel('Does it last')).toHaveTextContent(lineText(resultLines(t, 'today')[0]));
    expect(panel('Does it last')).toHaveTextContent('Spend $2,888 a month');
    expect(panel('Year by year')).toHaveTextContent(lineText(yearLines(t, 'today')[2]));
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
    await user.click(screen.getByRole('button', { name: "Today's dollars" }));
    expect(usePreferencesStore.getState().displayMode).toBe('nominal');
    expect(screen.getByText('$118,644 over')).toBeInTheDocument();
    expect(screen.getByText('$8,972 a month for 25 years')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Future dollars' }));
    expect(screen.getByText('$42,164 over')).toBeInTheDocument();
  });

  it('copies the result as plain text', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText } });
    await renderPage();
    await act(async () => {
      fireEvent.click(within(step('Does it last')).getByRole('button', { name: 'Copy' }));
    });
    expect(writeText).toHaveBeenCalledWith(resultText(trace(), 'today'));
    expect(writeText.mock.calls[0][0]).toMatch(/^Does it last to 90\? 998 of 1,000 runs still have money at 90 \(99\.8%\)\n/);
  });

  it('opens step 7 with the savings-rate chart and its named key points', async () => {
    const user = userEvent.setup();
    await renderPage();
    const seven = step('If I save more or less');
    expect(within(seven).queryByRole('img')).not.toBeInTheDocument();
    await user.click(within(seven).getByRole('button', { name: 'Open' }));
    expect(within(seven).getByRole('button', { name: 'Close' })).toHaveAttribute('aria-expanded', 'true');
    expect(within(seven).getByRole('img')).toHaveAccessibleName(/^Share of today's pay to save, by retirement age, to reach each age's need\./);
    expect(within(seven).getAllByRole('listitem').map((li) => li.textContent)).toEqual([
      '1saving 14% of pay now',
      // 1,164 a month brings the balance at 65 to step 4's 2,884,209 need.
      '265: needs about 13%',
    ]);
  });

  it('marks a re-run as updating and keeps the last results on screen', async () => {
    const user = userEvent.setup();
    await renderPage();
    const box = within(step('Retirement')).getByRole('textbox', { name: 'Spend a year' });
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

  it('opens Saved in place: balances, a holdings-valued account, add and remove', async () => {
    const user = userEvent.setup();
    await renderPage();
    const today = step('Today');
    await user.click(within(today).getByRole('button', { name: /^Saved/ }));
    const saved = within(today).getByRole('region', { name: 'Saved' });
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
    await user.click(within(saved).getByRole('button', { name: 'Done' }));
    expect(within(today).getByRole('button', { name: /^Saved/ })).toHaveTextContent('$38,775 in 2 accounts');
  });

  it('monthly saving: back to Auto, then the once-a-year timing of an IRA part', async () => {
    const user = userEvent.setup();
    seed([
      { path: 'ira.roth', value: true },
      { path: 'ira.rothMonthly', value: 200 },
    ]);
    await renderPage();
    const today = step('Today');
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
    const box = within(step('Today')).getByRole('textbox', { name: 'Pay a year' });
    await user.clear(box);
    await user.type(box, '130000{Enter}');
    expect(profile().income.grossPerPaycheck).toBe(5000);
  });

  it('Social Security: claiming age chips, its own figure and back to Auto', async () => {
    const user = userEvent.setup();
    await renderPage();
    const income = step('Other income');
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

  it('a saved claiming age off the list gets its note and no chip', async () => {
    const user = userEvent.setup();
    seed([{ path: 'retirementIncome.socialSecurityAge', value: 65 }]);
    await renderPage();
    const income = step('Other income');
    await user.click(within(income).getByRole('button', { name: /^Social Security/ }));
    const row = within(income).getByRole('region', { name: 'Social Security' });
    expect(row).toHaveTextContent('Saved age 65 is used until you pick one.');
    expect(within(row).queryByRole('button', { pressed: true })).not.toBeInTheDocument();
  });

  it('healthcare: its own yearly figure and back to the estimate', async () => {
    const user = userEvent.setup();
    await renderPage();
    const income = step('Other income');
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
    await user.click(screen.getByRole('button', { name: 'Assumptions' }));
    const panel = screen.getByRole('region', { name: 'Assumptions' });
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

  it('a retirement age at or below the age: the message, and one line instead of steps 4 to 8', async () => {
    const user = userEvent.setup();
    await renderPage();
    const box = within(step('Retirement')).getByRole('textbox', { name: 'Retire at' });
    await user.clear(box);
    await user.type(box, '30{Enter}');
    expect(within(step('Retirement')).getByRole('alert')).toHaveTextContent('The retirement age needs to be above your current age.');
    expect(screen.getByRole('status')).toHaveTextContent('Set retire at above your age to see the plan.');
    expect(queryStep('Does it last')).not.toBeInTheDocument();
    expect(queryStep('How it is computed')).not.toBeInTheDocument();
    expect(screen.queryByText('35 years saving, 25 years spending')).not.toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Can I retire at 30?');
  });

  it('a plan-to age below the retirement age names its own rule', async () => {
    const user = userEvent.setup();
    await renderPage();
    const box = within(step('Retirement')).getByRole('textbox', { name: 'Plan to age' });
    await user.clear(box);
    await user.type(box, '60{Enter}');
    expect(within(step('Retirement')).getByRole('alert')).toHaveTextContent('Life expectancy needs to be at least your retirement age.');
    expect(screen.getByRole('status')).toHaveTextContent('Set plan to age at or above retire at to see the plan.');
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
          copyText=""
          mathLines={[]}
          showMath={false}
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
