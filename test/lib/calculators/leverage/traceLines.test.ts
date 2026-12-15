/**
 * The leverage page's lines, read from the engine's trace. The drawing's
 * example (the default profile: $500 a month for 40 years from $25,000, 2x,
 * 500 markets) is checked against hand-computed figures in
 * test/lib/calculations/leverageTrace.test.ts; every string here is exact.
 */

import { describe, expect, it } from 'vitest';
import { simulateDcaComparison, type DcaComparisonInputs } from '@/lib/calculations/leverageComparison';
import type { LeverageTrace } from '@/lib/calculations/leverageTrace';
import {
  chartLabel,
  chartLines,
  chartPoints,
  costRate,
  dollars,
  dragRows,
  fundLines,
  gapLabel,
  horizonText,
  inputLines,
  keyPoints,
  marketLines,
  marketRows,
  marketsLabel,
  mathRate,
  methodText,
  monthlyRate,
  monthsBehindRow,
  multipleText,
  pageTitle,
  num,
  paidInLabel,
  recoveryLines,
  resultHeadline,
  resultLines,
  resultText,
  signedRelative,
  timingBehindRow,
  timingLines,
  timingRows,
  tableHeads,
  titles,
  typicalRows,
  TYPICAL_HEADING,
  wholePercent,
} from '@/lib/calculators/leverage/traceLines';
import { EXAMPLE, LEVERAGE_CASES } from '../../calculations/fixtures/leverageCases';

const traceOf = (inputs: DcaComparisonInputs): LeverageTrace => simulateDcaComparison(inputs).trace;
const t = traceOf(EXAMPLE);

describe('number formats', () => {
  it('formats dollars, math numbers and rates', () => {
    expect(dollars(776_691.675)).toBe('$776,692');
    expect(num(2_533_597.6)).toBe('2,533,598');
    expect(num(-145_679.4)).toBe('-145,679');
    expect(wholePercent(0.404)).toBe('40%');
    expect(costRate(0.045)).toBe('4.50%');
    expect(mathRate(0.38671)).toBe('38.67%');
    expect(monthlyRate(0.0461880215)).toBe('4.6188%');
  });

  it('signs a relative gap in ASCII, and leaves 0.0% unsigned', () => {
    expect(signedRelative(0.187564)).toBe('+18.8%');
    expect(signedRelative(-0.0316)).toBe('-3.2%');
    expect(signedRelative(-0.0004)).toBe('0.0%');
  });

  it('names the multiple and the horizon', () => {
    expect(multipleText(t)).toBe('2x');
    expect(multipleText(traceOf(LEVERAGE_CASES.leverage1point5))).toBe('1.5x');
    expect(horizonText(t)).toBe('40 years');
    expect(horizonText(traceOf(LEVERAGE_CASES.oneYear))).toBe('1 year');
    expect(horizonText(traceOf(LEVERAGE_CASES.fractionalYears))).toBe('33 months');
    expect(horizonText(traceOf({ ...EXAMPLE, years: 1 / 12, paths: 5 }))).toBe('1 month');
  });
});

describe('the drawing example, today\'s dollars', () => {
  it('titles the page and the steps', () => {
    expect(titles(t)).toEqual({
      page: 'Is a 2x fund worth it?',
      inputs: 'What goes in',
      fund: 'The 2x fund',
      result: 'After 40 years',
      markets: 'Good and bad markets',
      chart: 'Year by year',
      timing: 'Monthly or once a year',
      method: 'How it is computed',
    });
  });

  it('step 1: $265,000 paid in over 40 years', () => {
    expect(paidInLabel(t)).toBe('$265,000 paid in over 40 years');
    expect(inputLines(t)).toEqual([
      { expression: '25,000 + 500 x 480', result: '265,000', after: 'paid in' },
      { expression: '500 x 12', result: '6,000', after: 'a year, for the start-of-year timing' },
    ]);
  });

  it('step 2: the drag rows with their peeks, and the wire', () => {
    expect(dragRows(t)).toEqual({
      rows: [
        {
          id: 'volatility',
          label: 'Swings cost',
          value: '2.56%',
          lines: [
            { expression: '(2^2 - 2) / 2 x 0.16^2', result: '2.56%' },
            { note: 'a year, from resetting to the multiple every day as the index moves' },
          ],
        },
        {
          id: 'financing',
          label: 'Borrowing',
          value: '4.50%',
          lines: [{ expression: '(2 - 1) x 4.5%', result: '4.50%' }, 'a year, to borrow the exposure beyond 1x'],
        },
        { id: 'fee', label: 'Fund fee', value: '0.89%', lines: [] },
      ],
      total: { label: 'Drag a year', value: '7.95%' },
    });
    expect(marketsLabel(t)).toBe('500 markets, the same for both funds');
    expect(fundLines(t)).toEqual([
      { heading: 'Drag a year, against 2 times the index return' },
      { expression: '(2^2 - 2) / 2 x 0.16^2', result: '2.56%', after: 'swings' },
      { expression: '(2 - 1) x 4.5%', result: '4.50%', after: 'borrowing' },
      { expression: 'fund fee', result: '0.89%', equals: false },
      { expression: '2.56% + 4.50% + 0.89%', result: '7.95%', after: 'a year' },
      "the index fund's fee is 0.03%",
    ]);
  });

  it('step 3: 202 of 500, the typical balances and the gap', () => {
    expect(resultHeadline(t)).toEqual({
      count: '202 of 500',
      caption: 'markets where 2x ends behind the index fund',
      percent: '40%',
      lines: [
        { expression: '202 / 500', result: '40.4%' },
        { note: "a market counts when the 2x fund's ending balance is below the index fund's" },
      ],
    });
    expect(TYPICAL_HEADING).toBe('Typical ending balance');
    expect(typicalRows(t, 'today')).toEqual([
      {
        id: 'index',
        label: 'Index fund',
        value: '$776,692',
        lines: [
          'typical: the median of 500 markets',
          { expression: '1 in 10 end below', result: '$314,335', equals: false },
          { expression: '1 in 10 end above', result: '$2,427,008', equals: false },
          { expression: 'mean', result: '$1,156,575', equals: false },
        ],
      },
      {
        id: 'leveraged',
        label: '2x fund',
        value: '$922,371',
        lines: [
          { expression: '1 in 10 end below', result: '$162,750', equals: false },
          { expression: '1 in 10 end above', result: '$9,033,310', equals: false },
          { expression: 'mean', result: '$4,528,030', equals: false },
        ],
      },
    ]);
    expect(gapLabel(t, 'today')).toBe('2x typical: $145,679 more, +18.8%');
    expect(resultLines(t, 'today')).toEqual([
      { expression: '202 / 500', result: '40.4%', after: 'of markets end with 2x behind' },
      { heading: 'Typical ending balance, median of 500 markets' },
      { expression: 'index fund', result: '776,692', equals: false },
      { expression: '2x fund', result: '922,371', equals: false },
      { expression: '922,371 - 776,692', result: '145,679' },
      { expression: '145,679 / 776,692', result: '+18.8%', after: 'of the index fund' },
      { heading: "In today's dollars, at 3% inflation a year" },
      { expression: '2,533,598 / 1.03^40', result: '776,692', after: 'index fund' },
      { expression: '3,008,809 / 1.03^40', result: '922,371', after: '2x fund' },
    ]);
    expect(resultText(t, 'today')).toBe(
      [
        'After 40 years: 202 of 500 markets where 2x ends behind the index fund (40%)',
        "Typical ending balance, today's dollars:",
        'Index fund: $776,692',
        '2x fund: $922,371',
        '2x typical: $145,679 more, +18.8%',
      ].join('\n')
    );
  });

  it('step 4: the table, the recovery peek and the months trailed', () => {
    expect(marketRows(t, 'today').map(({ label, index, leveraged }) => [label, index, leveraged])).toEqual([
      ['1 in 10 end below', '$314,335', '$162,750'],
      ['Typical', '$776,692', '$922,371'],
      ['1 in 10 end above', '$2,427,008', '$9,033,310'],
      ['Worst fall', '39%', '74%'],
    ]);
    expect(marketRows(t, 'today')[3].lines).toEqual(recoveryLines(t));
    expect(recoveryLines(t)).toEqual([
      { note: 'the typical largest fall from a peak, and the gain that gets back to it' },
      { expression: 'index fund: 1 / (1 - 38.67%) - 1', result: '63%' },
      { expression: '2x fund: 1 / (1 - 73.53%) - 1', result: '278%' },
    ]);
    expect(monthsBehindRow(t)).toEqual({ label: 'Months 2x trailed the index', value: '194 of 480' });
    const lines = marketLines(t);
    expect(lines.slice(0, 5)).toEqual([
      { note: "each row sorts the 500 markets' ending balances for each fund" },
      { note: '1 in 10 end below: the 10th percentile; typical: the median; 1 in 10 end above: the 90th percentile' },
      { note: 'a percentile between two balances is interpolated from the two nearest' },
      { note: "worst fall: the fund price's largest drop from a peak, read at month ends; the median of 500 markets" },
      { note: 'months trailed: in each market, the months the 2x balance was below the index balance' },
    ]);
    expect(lines[lines.length - 1]).toEqual({
      expression: 'median of 500 markets',
      result: '193.5 of 480',
      equals: false,
      after: 'months',
    });
  });

  it('step 5: chart points by year and the three key points at 40 years', () => {
    const points = chartPoints(t, 'today');
    expect(points).toHaveLength(41);
    expect(points[0]).toEqual({ month: 0, years: 0, indexMedian: 25_000, leveragedMedian: 25_000, leveragedP10: 25_000 });
    expect(dollars(points[40].leveragedMedian)).toBe('$922,371');
    expect(keyPoints(t, 'today').map(({ id, number, label }) => [id, number, label])).toEqual([
      ['leveragedMedian', 1, '2x typical, $922,371'],
      ['indexMedian', 2, 'index typical, $776,692'],
      ['leveragedP10', 3, '2x in a bad market, $162,750'],
    ]);
    expect(keyPoints(t, 'today')[0].balance).toBe(points[40].leveragedMedian);
    expect(chartLabel(t, 'today')).toBe(
      "Balance by year in today's dollars, after 40 years: 2x typical, $922,371; index typical, $776,692; 2x in a bad market, $162,750"
    );
    expect(chartLines(t)).toEqual([
      { note: "each year: the median of 500 markets for each fund, and the 2x fund's 10th percentile (a bad market)" },
      { note: 'monthly contributions; each median is taken at its own time, so a line need not follow one market' },
    ]);
  });

  it('step 6: the timing table and its math', () => {
    expect(timingRows(t, 'today')).toEqual([
      { id: 'monthly', label: 'Monthly, $500', index: '$776,692', leveraged: '$922,371' },
      { id: 'yearStart', label: 'Start of each year, $6,000', index: '$795,615', leveraged: '$949,194' },
    ]);
    expect(timingBehindRow(t)).toEqual({ label: '2x ends behind', value: '40% monthly, 40% yearly' });
    expect(timingLines(t, 'today')).toEqual([
      { heading: 'Monthly, 500 at the start of every month' },
      { expression: '922,371 - 776,692', result: '145,679' },
      { expression: '145,679 / 776,692', result: '+18.8%', after: 'of the index fund' },
      { expression: '202 / 500', result: '40.4%', after: 'end behind' },
      { heading: 'Start of each year, 6,000 in the first month of each year' },
      { expression: '949,194 - 795,615', result: '153,579' },
      { expression: '153,579 / 795,615', result: '+19.3%', after: 'of the index fund' },
      { expression: '202 / 500', result: '40.4%', after: 'end behind' },
      { note: 'both timings pay in 265,000 and use the same markets' },
    ]);
  });

  it('step 7: the risk sentences, the model with these numbers, not modeled and defaults', () => {
    const m = methodText(t);
    expect(m.risk).toHaveLength(2);
    expect(m.lines).toEqual([
      { heading: 'Each month, in each of 500 markets' },
      { expression: 'sigma_m = 0.16 / sqrt(12)', result: '4.6188%' },
      { expression: 'mu_m = (ln(1 + 0.1) - 0.16^2 / 2) / 12', result: '0.6876%' },
      "z ~ Normal(0.6876%, 4.6188%): the index's log return",
      { expression: 'index fund r = z - 0.03% / 12', result: 'z - 0.0025%' },
      { expression: '2x fund r = 2 z - (2.56% + 4.50% + 0.89%) / 12', result: '2 z - 0.6625%' },
      { heading: 'Balances' },
      'monthly: balance = (balance + 500) x e^r, every month',
      'start of each year: balance = (balance + 6,000) x e^r in the first month of each year, balance x e^r in the others',
      { note: "r is that fund's log return for the month; every stream starts at 25,000" },
      { heading: 'Markets' },
      { note: 'both funds and both timings use the same 480 draws in each market (seed 20260812)' },
      { note: 'with 500 markets the shares and medians carry sampling error of a few percentage points; it shrinks with 1 / sqrt(markets)' },
    ]);
    expect(m.notModeled).toContain('Taxes');
    expect(m.defaults).toEqual([
      'Leveraged fund fee 0.89% (ProShares SSO)',
      'Index fund fee 0.03% (VOO, IVV)',
      'Borrowing 4.5%: a 3-month Treasury bill rate of about 4% plus 0.5 point',
      'Index return 10% a year, volatility 16% (long-run S&P 500)',
      '500 markets, seed 20260812',
    ]);
  });

  it('prints only ASCII', () => {
    const everything = JSON.stringify([
      titles(t),
      dragRows(t),
      fundLines(t),
      resultLines(t, 'today'),
      resultText(t, 'nominal'),
      marketRows(t, 'today'),
      marketLines(t),
      keyPoints(t, 'today'),
      timingLines(t, 'nominal'),
      methodText(t),
    ]);
    expect(everything).toMatch(/^[\x20-\x7e]*$/);
  });
});

describe('the drawing example, future dollars', () => {
  it('prints the nominal figures and no conversion', () => {
    expect(typicalRows(t, 'nominal').map((row) => row.value)).toEqual(['$2,533,598', '$3,008,809']);
    expect(gapLabel(t, 'nominal')).toBe('2x typical: $475,212 more, +18.8%');
    const lines = resultLines(t, 'nominal');
    expect(lines).not.toContainEqual({ heading: "In today's dollars, at 3% inflation a year" });
    expect(lines).toContainEqual({ expression: '3,008,809 - 2,533,598', result: '475,212' });
    expect(resultText(t, 'nominal')).toContain('Typical ending balance, future dollars:');
    expect(chartLabel(t, 'nominal')).toContain('Balance by year in future dollars');
    expect(chartPoints(t, 'nominal')[40].leveragedMedian).toBe(t.end.leveragedMedian);
    expect(keyPoints(t, 'nominal')[2].label).toBe('2x in a bad market, $530,895');
  });
});

describe('page title and table heads', () => {
  it('names the ratio, before any run and from the trace alike', () => {
    expect(pageTitle(2)).toBe('Is a 2x fund worth it?');
    expect(pageTitle(3)).toBe('Is a 3x fund worth it?');
    expect(pageTitle(1)).toBe("What does a 1x fund's fee cost?");
    expect(pageTitle(2.5)).toBe('Is a 2.5x fund worth it?');
    expect(pageTitle(t.leverageRatio)).toBe(titles(t).page);
  });

  it('heads the Index | 2x tables', () => {
    expect(tableHeads(t)).toEqual({ index: 'Index', leveraged: '2x' });
    expect(tableHeads(traceOf(LEVERAGE_CASES.leverage1point5))).toEqual({ index: 'Index', leveraged: '1.5x' });
  });
});

describe('other cases', () => {
  it('1x: a true title, no swings or borrowing, the funds differ only in fee', () => {
    const one = traceOf(LEVERAGE_CASES.leverage1);
    expect(titles(one).page).toBe("What does a 1x fund's fee cost?");
    expect(titles(one).fund).toBe('The 1x fund');
    expect(dragRows(one).rows.map((row) => row.value)).toEqual(['0.00%', '0.00%', '0.89%']);
    expect(dragRows(one).total.value).toBe('0.89%');
    const model = methodText(one).lines[5];
    expect(model).toEqual({ expression: '1x fund r = z - (0.00% + 0.00% + 0.89%) / 12', result: 'z - 0.0742%' });
    // A higher fee every month: the 1x fund ends behind in every market.
    expect(resultHeadline(one).count).toBe('60 of 60');
    expect(gapLabel(one, 'nominal')).toMatch(/^1x typical: \$[\d,]+ less, -\d+\.\d%$/);
  });

  it('1.5x: the ratio follows the input', () => {
    const t15 = traceOf(LEVERAGE_CASES.leverage1point5);
    expect(titles(t15).page).toBe('Is a 1.5x fund worth it?');
    expect(dragRows(t15).rows[0].lines[0]).toEqual({ expression: '(1.5^2 - 1.5) / 2 x 0.16^2', result: '0.96%' });
    expect(dragRows(t15).rows[1].lines[0]).toEqual({ expression: '(1.5 - 1) x 4.5%', result: '2.25%' });
    expect(fundLines(t15)[0]).toEqual({ heading: 'Drag a year, against 1.5 times the index return' });
  });

  it('below 1x the fixed monthly term can be positive', () => {
    const half = traceOf({ ...EXAMPLE, leverageRatio: 0.5, years: 2, paths: 10 });
    const model = methodText(half).lines[5];
    expect(model).toMatchObject({ result: expect.stringMatching(/^0\.5 z \+ \d/) });
  });

  it('33 months: the step title in months and the prorated last deposit', () => {
    const f = traceOf(LEVERAGE_CASES.fractionalYears);
    expect(titles(f).result).toBe('After 33 months');
    expect(paidInLabel(f)).toBe('$41,500 paid in over 33 months');
    expect(methodText(f).lines).toContainEqual({ expression: 'the last 9 months get 6,000 x 9 / 12', result: '4,500' });
    expect(resultLines(f, 'today')).toContainEqual(
      expect.objectContaining({ expression: expect.stringMatching(/ \/ 1\.03\^2\.75$/) })
    );
  });

  it('half a year: the chart is by month', () => {
    const h = traceOf(LEVERAGE_CASES.halfYear);
    expect(chartPoints(h, 'today')).toHaveLength(7);
    expect(chartLines(h)[0]).toEqual({ note: expect.stringMatching(/^each month: /) });
  });

  it('no monthly amount: the model says both timings hold the starting balance', () => {
    const n = traceOf(LEVERAGE_CASES.noMonthly);
    expect(methodText(n).lines).toContainEqual({ note: 'no monthly amount: both timings hold only the starting 25,000' });
    expect(timingRows(n, 'nominal').map((row) => row.label)).toEqual(['Monthly, $0', 'Start of each year, $0']);
  });

  it('one market: singular, and its own 1 in 10', () => {
    const s = traceOf(LEVERAGE_CASES.singlePath);
    expect(marketsLabel(s)).toBe('1 market, the same for both funds');
    expect(resultHeadline(s).count).toMatch(/^[01] of 1$/);
  });

  it('nothing paid in: the gap is the same and no relative gap prints', () => {
    const z = traceOf({ ...EXAMPLE, monthlyContribution: 0, startingBalance: 0, years: 2, paths: 10 });
    expect(z.gaps.dca.relative).toBeNull();
    expect(gapLabel(z, 'today')).toBe('2x typical: the same as the index fund');
    expect(resultLines(z, 'nominal')).not.toContainEqual(expect.objectContaining({ after: 'of the index fund' }));
  });

  it('a total loss prints no recovery gain', () => {
    const lost: LeverageTrace = {
      ...t,
      drawdown: { ...t.drawdown, leveraged: { median: 1, recoveryGain: null } },
    };
    expect(recoveryLines(lost)[2]).toEqual({ expression: '2x fund: a 100% fall', result: 'no recovery', equals: false });
  });
});
