/**
 * The rebuilt leverage page (app/(site)/tools/leverage-comparison): seven
 * steps read from the shared profile, the run store's result and its trace
 * (the worker runner's in-thread fallback in jsdom). On the default profile
 * (the drawing's example: $500 a month, 40 years, $25,000, 2x) the figures
 * on screen are the formatter's for that trace; edits write through to the
 * profile; a failing input rule replaces steps 3 to 7 with one line.
 */

import React from 'react';
import { renderToString } from 'react-dom/server';
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ThemeProvider } from '@/contexts/ThemeContext';
import LeveragePage, { metadata } from '@/app/(site)/tools/leverage-comparison/page';
import {
  chartLabel,
  chartLines,
  dragRows,
  fundLines,
  gapLabel,
  inputLines,
  keyPoints,
  marketLines,
  marketRows,
  methodText,
  monthsBehindRow,
  paidInLabel,
  resultHeadline,
  resultLines,
  resultText,
  timingBehindRow,
  timingLines,
  timingRows,
  typicalRows,
  type TraceLine,
} from '@/lib/calculators/leverage/traceLines';
import type { Write } from '@/lib/fields/types';
import { useLeverageStore } from '@/lib/store/leverageStore';
import { usePreferencesStore } from '@/lib/store/preferencesStore';
import { useProfileStore } from '@/lib/store/profileStore';
import { clearBrowserState, resetProfileStore } from '@/test/utils/stores';

const store = useLeverageStore;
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

/** A table's rows as [label, index, leveraged] text, the head row first. */
const tableRows = (scope: HTMLElement) =>
  within(scope)
    .getAllByRole('row')
    .map((row) => Array.from(row.children).map((cell) => visibleText(cell as HTMLElement)));

function seed(writes: Write[]) {
  useProfileStore.getState().setValues(writes);
}

/** Waits for the run under way (the debounce, then the in-thread simulation). */
async function settle() {
  await act(async () => {
    await store.getState().flush();
  });
}

/** Renders the page and waits for its first results. */
async function renderPage() {
  render(<LeveragePage />, { wrapper: ThemeProvider });
  await settle();
  return screen.findByText(/ of 500$/, {}, { timeout: 30000 });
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
  it("sets the leverage color on its root, so the highlight inside is that calculator's", () => {
    resetProfileStore({ hydrated: false });
    const html = renderToString(<LeveragePage />);
    expect(html.startsWith('<div data-calculator="leverage" class="contents">')).toBe(true);
  });

  it('takes its title and description from the registry', () => {
    expect(metadata.title).toBe('Leverage Comparison');
  });

  it('renders steps 1 and 2 from the default profile on the server, with no results', () => {
    resetProfileStore({ hydrated: false });
    const html = renderToString(<LeveragePage />);
    expect(html).toContain('Is a 2x fund worth it?');
    expect(html).toContain('What goes in');
    expect(html).toContain('The 2x fund');
    expect(html).toContain('Loading results');
    expect(html).not.toContain('After 40 years');
  });

  it('says it is running before the first result lands', () => {
    render(<LeveragePage />, { wrapper: ThemeProvider });
    expect(screen.getByRole('status')).toHaveTextContent('Running the markets');
    expect(queryStep('After')).not.toBeInTheDocument();
  });
});

describe('the drawing example', () => {
  it('shows the seven steps, the wires and the drawing figures', async () => {
    await renderPage();
    const t = trace();
    expect(screen.getByRole('heading', { level: 1, name: 'Is a 2x fund worth it?' })).toBeInTheDocument();
    const settings = screen.getByRole('group', { name: 'Settings' });
    expect(within(settings).getAllByRole('button').map((b) => b.textContent)).toEqual(['Assumptions', "Today's dollars"]);
    expect(
      within(screen.getByRole('list', { name: 'Leverage steps' }))
        .getAllByRole('heading', { level: 3 })
        .map((h) => h.textContent)
    ).toEqual([
      '1What goes in',
      '2The 2x fund',
      '3After 40 years',
      '4Good and bad markets',
      '5Year by year',
      '6Monthly or once a year',
      '7How it is computed',
    ]);
    const wires = ['$265,000 paid in over 40 years', '500 markets, the same for both funds', '2x typical: $145,679 more, +18.8%'];
    for (const wire of wires) expect(screen.getByText(wire)).toBeInTheDocument();
    expect(paidInLabel(t)).toBe(wires[0]);
    expect(gapLabel(t, 'today')).toBe(wires[2]);

    const inputs = step('What goes in');
    expect(within(inputs).getByRole('textbox', { name: 'Each month' })).toHaveValue('$500');
    expect(within(inputs).getByRole('textbox', { name: 'For years' })).toHaveValue('40');
    expect(within(inputs).getByRole('textbox', { name: 'Starting with' })).toHaveValue('$25,000');
    expect(within(inputs).queryByText('auto')).not.toBeInTheDocument();

    const fund = step('The 2x fund');
    expect(within(within(fund).getByRole('group', { name: 'Leverage' })).getAllByRole('button').map((b) => [b.textContent, b.getAttribute('aria-pressed')])).toEqual([
      ['1x', 'false'],
      ['2x', 'true'],
      ['3x', 'false'],
    ]);
    const drag = dragRows(t);
    const fundText = visibleText(fund);
    for (const row of [...drag.rows, drag.total]) expect(fundText).toContain(`${row.label}${row.value}`);
    expect(fundText).toContain('Swings cost2.56%Borrowing4.50%Fund fee0.89%Drag a year7.95%');

    const result = step('After 40 years');
    expect(result).toHaveAttribute('data-variant', 'result');
    const head = resultHeadline(t);
    expect(visibleText(result)).toContain(`${head.count}${head.caption}${head.percent}`);
    expect(visibleText(result)).toContain('202 of 500markets where 2x ends behind the index fund40%');
    const typical = within(result).getByRole('region', { name: 'Typical ending balance' });
    expect(within(typical).getAllByRole('listitem').map(visibleText)).toEqual(typicalRows(t, 'today').map((row) => `${row.label}${row.value}`));
    expect(within(typical).getAllByRole('listitem').map(visibleText)).toEqual(['Index fund$776,692', '2x fund$922,371']);

    const markets = step('Good and bad markets');
    expect(tableRows(markets)).toEqual([
      ['', 'Index', '2x'],
      ...marketRows(t, 'today').map((row) => [row.label, row.index, row.leveraged]),
    ]);
    expect(tableRows(markets)).toEqual([
      ['', 'Index', '2x'],
      ['1 in 10 end below', '$314,335', '$162,750'],
      ['Typical', '$776,692', '$922,371'],
      ['1 in 10 end above', '$2,427,008', '$9,033,310'],
      ['Worst fall', '39%', '74%'],
    ]);
    const months = monthsBehindRow(t);
    expect(visibleText(markets)).toContain(`${months.label}${months.value}`);
    expect(visibleText(markets)).toContain('Months 2x trailed the index194 of 480');

    const years = step('Year by year');
    expect(within(years).getByRole('img')).toHaveAccessibleName(chartLabel(t, 'today'));
    expect(within(years).getAllByRole('listitem').map((li) => li.textContent)).toEqual(
      keyPoints(t, 'today').map((k) => `${k.number}${k.label}`)
    );
    expect(within(years).getAllByRole('listitem').map((li) => li.textContent)).toEqual([
      '12x typical, $922,371',
      '2index typical, $776,692',
      '32x in a bad market, $162,750',
    ]);
  });

  it('carries no advice sentences and none of the dropped timing sentences or the warning box', async () => {
    const user = userEvent.setup();
    await renderPage();
    await user.click(within(step('Monthly or once a year')).getByRole('button', { name: 'Open' }));
    await user.click(within(step('How it is computed')).getByRole('button', { name: 'Open' }));
    const page = document.body.textContent ?? '';
    for (const text of [
      'Consider',
      'risky',
      'should',
      'Leveraged ETF risk',
      'test of behavior',
      'Both timings use the same simulated markets, so the difference',
      "Each year's amount goes in at the start of the year",
      'within the sampling error',
      'Paths where the',
      'Recovering from the median',
    ]) {
      expect(page).not.toContain(text);
    }
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('opens the peeks with the trace lines', async () => {
    const user = userEvent.setup();
    await renderPage();
    await user.click(screen.getByRole('button', { name: 'Show the math for 202 of 500' }));
    expect(screen.getByRole('dialog', { name: 'Show the math for 202 of 500' })).toHaveTextContent('202 / 500 = 40.4%');
    await user.click(screen.getByRole('button', { name: 'Show the math for Swings cost' }));
    expect(screen.getByRole('dialog', { name: 'Show the math for Swings cost' })).toHaveTextContent('(2^2 - 2) / 2 x 0.16^2 = 2.56%');
    await user.click(screen.getByRole('button', { name: 'Show the math for Worst fall' }));
    expect(screen.getByRole('dialog', { name: 'Show the math for Worst fall' })).toHaveTextContent('the typical largest fall from a peak');
    await user.click(screen.getByRole('button', { name: 'Show the math for 2x fund' }));
    expect(screen.getByRole('dialog', { name: 'Show the math for 2x fund' })).toHaveTextContent('1 in 10 end below $162,750');
    // The fee row has no peek.
    expect(screen.queryByRole('button', { name: 'Show the math for Fund fee' })).not.toBeInTheDocument();
  });

  it('with Show math on, shows each step its own lines and no peeks', async () => {
    const user = userEvent.setup();
    await renderPage();
    await user.click(screen.getByRole('switch', { name: 'Show math' }));
    expect(screen.queryAllByRole('button', { name: /^Show the math/ })).toHaveLength(0);
    const panel = (title: string) => within(step(title)).getByTestId('math-panel');
    const t = trace();
    expect(panel('What goes in')).toHaveTextContent(inputLines(t).map(lineText).join(''));
    expect(panel('What goes in')).toHaveTextContent('25,000 + 500 x 480 = 265,000 paid in');
    expect(panel('The 2x fund')).toHaveTextContent(fundLines(t).map(lineText).join(''));
    expect(panel('After 40 years')).toHaveTextContent(resultLines(t, 'today').map(lineText).join(''));
    expect(panel('Good and bad markets')).toHaveTextContent(marketLines(t).map(lineText).join(''));
    expect(panel('Year by year')).toHaveTextContent(chartLines(t).map(lineText).join(''));
    // Steps 6 and 7 show nothing until opened.
    expect(within(step('Monthly or once a year')).queryByTestId('math-panel')).not.toBeInTheDocument();
    await user.click(within(step('Monthly or once a year')).getByRole('button', { name: 'Open' }));
    expect(panel('Monthly or once a year')).toHaveTextContent(timingLines(t, 'today').map(lineText).join(''));
  });

  it('opens and closes step 6: the timing table and the share behind, no sentences', async () => {
    const user = userEvent.setup();
    await renderPage();
    const six = step('Monthly or once a year');
    expect(within(six).queryByRole('table')).not.toBeInTheDocument();
    await user.click(within(six).getByRole('button', { name: 'Open' }));
    expect(within(six).getByRole('button', { name: 'Close' })).toHaveAttribute('aria-expanded', 'true');
    const t = trace();
    expect(tableRows(six)).toEqual([['', 'Index', '2x'], ...timingRows(t, 'today').map((row) => [row.label, row.index, row.leveraged])]);
    expect(tableRows(six)).toEqual([
      ['', 'Index', '2x'],
      ['Monthly, $500', '$776,692', '$922,371'],
      ['Start of each year, $6,000', '$795,615', '$949,194'],
    ]);
    const behind = timingBehindRow(t);
    expect(visibleText(six)).toContain(`${behind.label}${behind.value}`);
    expect(visibleText(six)).toContain('2x ends behind40% monthly, 40% yearly');
    expect(six.querySelectorAll('p')).toHaveLength(0);
    await user.click(within(six).getByRole('button', { name: 'Close' }));
    expect(within(six).queryByRole('table')).not.toBeInTheDocument();
    expect(within(six).getByRole('button', { name: 'Open' })).toHaveAttribute('aria-expanded', 'false');
  });

  it('opens and closes step 7: the risk sentences first, the model, then the two lists', async () => {
    const user = userEvent.setup();
    await renderPage();
    const seven = step('How it is computed');
    await user.click(within(seven).getByRole('button', { name: 'Open' }));
    const method = methodText(trace());
    const paragraphs = Array.from(seven.querySelectorAll('p')).map((p) => p.textContent);
    expect(paragraphs).toEqual(method.risk);
    expect(within(seven).getByTestId('math-panel')).toHaveTextContent(method.lines.map(lineText).join(''));
    expect(within(within(seven).getByRole('region', { name: 'Not modeled' })).getAllByRole('listitem').map((li) => li.textContent)).toEqual(
      method.notModeled
    );
    expect(
      within(within(seven).getByRole('region', { name: 'Default assumptions' })).getAllByRole('listitem').map((li) => li.textContent)
    ).toEqual(method.defaults);
    await user.click(within(seven).getByRole('button', { name: 'Close' }));
    expect(seven.querySelectorAll('p')).toHaveLength(0);
  });

  it('switches to future dollars and back, a display preference only', async () => {
    const user = userEvent.setup();
    await renderPage();
    await user.click(screen.getByRole('button', { name: "Today's dollars" }));
    expect(usePreferencesStore.getState().displayMode).toBe('nominal');
    expect(screen.getByText(gapLabel(trace(), 'nominal'))).toBeInTheDocument();
    expect(screen.getByText('$265,000 paid in over 40 years')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Future dollars' }));
    expect(screen.getByText('2x typical: $145,679 more, +18.8%')).toBeInTheDocument();
  });

  it('copies the result as plain text', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText } });
    await renderPage();
    await act(async () => {
      fireEvent.click(within(step('After 40 years')).getByRole('button', { name: 'Copy' }));
    });
    expect(writeText).toHaveBeenCalledWith(resultText(trace(), 'today'));
    expect(writeText.mock.calls[0][0]).toMatch(/^After 40 years: 202 of 500 markets where 2x ends behind the index fund \(40%\)\n/);
  });

  it('marks a re-run as updating and keeps the last results on screen', async () => {
    const user = userEvent.setup();
    await renderPage();
    const box = within(step('What goes in')).getByRole('textbox', { name: 'Each month' });
    await user.clear(box);
    await user.type(box, '900{Enter}');
    expect(store.getState().pending).toBe(true);
    expect(within(step('After 40 years')).getByRole('status')).toHaveTextContent('updating');
    expect(visibleText(step('After 40 years'))).toContain('202 of 500');
    await settle();
    expect(store.getState().pending).toBe(false);
    expect(within(step('After 40 years')).getByRole('status')).toHaveTextContent('');
    expect(screen.getByText(paidInLabel(trace()))).toBeInTheDocument();
    expect(paidInLabel(trace())).toBe('$457,000 paid in over 40 years');
  });
});

describe('editing', () => {
  it('each month: a typed amount overrides Auto, and Auto $500 goes back', async () => {
    const user = userEvent.setup();
    await renderPage();
    const inputs = step('What goes in');
    const box = within(inputs).getByRole('textbox', { name: 'Each month' });
    await user.clear(box);
    await user.type(box, '750{Enter}');
    expect(profile().leverage.monthlyContribution).toBe(750);
    expect(within(inputs).queryByText('auto')).not.toBeInTheDocument();
    const back = within(inputs).getByRole('button', { name: 'Each month: back to Auto $500' });
    expect(back).toHaveTextContent('Auto $500');
    await user.click(back);
    expect(profile().leverage.monthlyContribution).toBeNull();
    expect(within(inputs).getByRole('textbox', { name: 'Each month' })).toHaveValue('$500');
    expect(within(inputs).queryByRole('button', { name: 'Each month: back to Auto $500' })).not.toBeInTheDocument();
  });

  it('for years and starting with write their own overrides and go back to Auto', async () => {
    const user = userEvent.setup();
    await renderPage();
    const inputs = step('What goes in');
    const years = within(inputs).getByRole('textbox', { name: 'For years' });
    await user.clear(years);
    await user.type(years, '20{Enter}');
    expect(profile().leverage.years).toBe(20);
    const start = within(inputs).getByRole('textbox', { name: 'Starting with' });
    await user.clear(start);
    await user.type(start, '10000{Enter}');
    expect(profile().leverage.startingBalance).toBe(10000);
    await settle();
    expect(screen.getByText('$130,000 paid in over 20 years')).toBeInTheDocument();
    await user.click(within(inputs).getByRole('button', { name: 'For years: back to Auto 40 years' }));
    expect(profile().leverage.years).toBeNull();
    await user.click(within(inputs).getByRole('button', { name: 'Starting with: back to Auto $25,000' }));
    expect(profile().leverage.startingBalance).toBeNull();
  });

  it('the auto values follow the profile', async () => {
    seed([
      { path: 'investing.taxableMonthlyContribution', value: 300 },
      { path: 'person.age', value: 45 },
    ]);
    await renderPage();
    const inputs = step('What goes in');
    expect(within(inputs).getByRole('textbox', { name: 'Each month' })).toHaveValue('$300');
    expect(within(inputs).getByRole('textbox', { name: 'For years' })).toHaveValue('20');
    expect(screen.getByRole('heading', { level: 3, name: 'After 20 years' })).toBeInTheDocument();
  });

  it('ratio chips: 3x writes the ratio and retitles the page', async () => {
    const user = userEvent.setup();
    await renderPage();
    await user.click(within(step('The 2x fund')).getByRole('button', { name: '3x' }));
    expect(profile().strategy.leverageRatio).toBe(3);
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Is a 3x fund worth it?');
    await settle();
    const fund = step('The 3x fund');
    expect(within(fund).getByRole('button', { name: '3x' })).toHaveAttribute('aria-pressed', 'true');
    expect(visibleText(fund)).toContain(`Swings cost${dragRows(trace()).rows[0].value}`);
    expect(screen.getByText(/^3x typical: /)).toBeInTheDocument();
  });

  it('1x: the title and rows the formatter gives for it', async () => {
    seed([{ path: 'strategy.leverageRatio', value: 1 }]);
    await renderPage();
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent("What does a 1x fund's fee cost?");
    const fund = step('The 1x fund');
    expect(visibleText(fund)).toContain('Swings cost0.00%Borrowing0.00%Fund fee0.89%Drag a year0.89%');
    expect(visibleText(step('After 40 years'))).toContain('markets where 1x ends behind the index fund');
  });

  it('a saved ratio off the list gets its own chip', async () => {
    seed([{ path: 'strategy.leverageRatio', value: 2.5 }]);
    await renderPage();
    const chips = within(step('The 2.5x fund')).getByRole('group', { name: 'Leverage' });
    expect(within(chips).getAllByRole('button').map((b) => [b.textContent, b.getAttribute('aria-pressed')])).toEqual([
      ['1x', 'false'],
      ['2x', 'false'],
      ['2.5x', 'true'],
      ['3x', 'false'],
    ]);
  });

  it('no monthly amount: the timing step still reads, both rows hold the starting balance', async () => {
    const user = userEvent.setup();
    seed([{ path: 'leverage.monthlyContribution', value: 0 }]);
    await renderPage();
    const six = step('Monthly or once a year');
    await user.click(within(six).getByRole('button', { name: 'Open' }));
    const rows = tableRows(six);
    expect(rows.map((row) => row[0])).toEqual(['', 'Monthly, $0', 'Start of each year, $0']);
    expect(rows[1].slice(1)).toEqual(rows[2].slice(1));
    expect(visibleText(six)).toContain(`${timingBehindRow(trace()).label}${timingBehindRow(trace()).value}`);
  });

  it('nothing in: the message on step 1 only, and steps 3 to 7 hidden', async () => {
    const user = userEvent.setup();
    seed([{ path: 'leverage.startingBalance', value: 0 }]);
    await renderPage();
    const box = within(step('What goes in')).getByRole('textbox', { name: 'Each month' });
    await user.clear(box);
    await user.type(box, '0{Enter}');
    await settle();
    expect(within(step('What goes in')).getByRole('alert')).toHaveTextContent('Enter a monthly contribution or a starting balance.');
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
    expect(screen.queryByText(/to see the markets/)).not.toBeInTheDocument();
    expect(queryStep('After')).not.toBeInTheDocument();
    expect(queryStep('How it is computed')).not.toBeInTheDocument();
    expect(screen.queryByText(/paid in over/)).not.toBeInTheDocument();
    expect(step('The 2x fund')).toBeInTheDocument();
  });

  it('the assumptions panel: two groups of rates, never more than three sliders, and Restore defaults', async () => {
    const user = userEvent.setup();
    await renderPage();
    await user.click(screen.getByRole('button', { name: 'Assumptions' }));
    const panel = screen.getByRole('region', { name: 'Assumptions' });
    const sliders = () => within(panel).getAllByRole('slider').map((s) => s.getAttribute('aria-label'));
    expect(sliders()).toEqual(['Index return', 'Volatility', 'Borrowing']);
    expect(within(panel).getByRole('textbox', { name: 'Index return' })).toHaveValue('10%');
    const vol = within(panel).getByRole('textbox', { name: 'Volatility' });
    await user.clear(vol);
    await user.type(vol, '20{Enter}');
    expect(profile().assumptions.leverage.indexVolatility).toBe(0.2);
    await user.click(within(panel).getByRole('button', { name: 'Fees' }));
    expect(sliders()).toEqual(['Fund fee', 'Index fee']);
    const fee = within(panel).getByRole('textbox', { name: 'Fund fee' });
    await user.clear(fee);
    await user.type(fee, '0.95{Enter}');
    expect(profile().assumptions.leverage.expenseRatio).toBe(0.0095);
    await user.click(within(panel).getByRole('button', { name: 'Restore defaults' }));
    expect(profile().assumptions.leverage.expenseRatio).toBe(0.0089);
    expect(profile().assumptions.leverage.indexVolatility).toBe(0.16);
  });
});
