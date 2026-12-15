/**
 * The retirement page's lines, read from the engine's trace. The drawing's
 * example (age 30, $25,000 saved, $1,220 a month, retire at 65 on $41,000 a
 * year, plan to 90, Social Security at 67) is worked by hand in
 * test/lib/calculations/retirementTrace.test.ts; every string here is exact.
 */

import { describe, expect, it } from 'vitest';
import { calculateRetirementAnalysis, type RetirementInputs } from '@/lib/calculations/retirement';
import type { RetirementTrace } from '@/lib/calculations/retirementTrace';
import {
  atRetirementLines,
  chartPoints,
  dollars,
  drawRateLines,
  drawRateText,
  gapLabel,
  growth,
  healthcareLabel,
  keyPoints,
  mathRate,
  monthlyLabel,
  needHaveBars,
  num,
  otherIncomeLines,
  planWireLabel,
  rate,
  resultHeadline,
  resultLines,
  retirementLines,
  saveMoreOptions,
  scenarioLabel,
  scenarioLines,
  scenarioRows,
  socialSecurityChips,
  socialSecurityLabel,
  chartLabel,
  titles,
  todayLabel,
  todayLines,
  yearLines,
  yearRows,
  yearsLabel,
  type TraceLine,
} from '@/lib/calculators/retirement/traceLines';
import { EXAMPLE, RETIREMENT_CASES } from '../../calculations/fixtures/retirementCases';

const traceOf = (inputs: RetirementInputs): RetirementTrace => calculateRetirementAnalysis(inputs).trace;
const T = traceOf(EXAMPLE);
const CASE = (name: string) => traceOf(RETIREMENT_CASES[name]);

/** A line as the panel prints it. */
const text = (line: TraceLine): string => {
  if (typeof line === 'string') return line;
  if ('heading' in line) return `## ${line.heading}`;
  if ('note' in line) return line.note;
  return `${line.expression}${line.equals === false ? ' ' : ' = '}${line.result}${line.after ? ` ${line.after}` : ''}`;
};
const texts = (lines: readonly TraceLine[]) => lines.map(text);

describe('number formats', () => {
  it('dollars, bare numbers, rates and growth factors', () => {
    expect(dollars(1067164.2)).toBe('$1,067,164');
    expect(num(115368.36)).toBe('115,368');
    expect(num(-539244.4)).toBe('-539,244');
    expect(rate(0.038419)).toBe('3.8%');
    expect(rate(0.998)).toBe('99.8%');
    expect(mathRate(0.038419)).toBe('3.84%');
    expect(mathRate(0.0652)).toBe('6.52%');
    expect(growth(0.03, 35)).toBe('1.03^35');
    expect(growth(0.055, 2)).toBe('1.055^2');
  });
});

describe('the drawing example, today\'s dollars', () => {
  it('titles', () => {
    expect(titles(T)).toEqual({ page: 'Can I retire at 65?', atRetirement: 'At 65', result: 'Does it last to 90?' });
  });

  it('step 1: the wire and the saving a year', () => {
    expect(todayLabel(T)).toBe('$25,000 + $1,220 a month');
    expect(texts(todayLines(T))).toEqual(['1,220 x 12 = 14,640 saved a year']);
  });

  it('step 2: the wire and the spans', () => {
    expect(yearsLabel(T)).toBe('35 years saving, 25 years spending');
    expect(texts(retirementLines(T))).toEqual([
      '65 - 30 = 35 years saving',
      '90 - 65 = 25 years spending',
      '41,000 x 1.03^35 = 115,368 a year at 65',
    ]);
  });

  it('step 3: Social Security chips and the healthcare note', () => {
    expect(socialSecurityChips(T)).toEqual([
      { age: 62, label: '62: $28,251', selected: false },
      { age: 67, label: '67: $40,359', selected: true },
      { age: 70, label: '70: $50,045', selected: false },
    ]);
    expect(healthcareLabel(T)).toBe('estimated from age');
    expect(socialSecurityLabel(T)).toBe('$40,359 a year from 67');
    expect(texts(otherIncomeLines(T))).toEqual([
      "## Social Security, a year in today's dollars",
      '40,359 x 70% = 28,251 claimed at 62',
      '40,359 x 100% = 40,359 claimed at 67 (this plan)',
      '40,359 x 124% = 50,045 claimed at 70',
      'it grows with inflation and offsets withdrawals from age 67',
      '## Healthcare, estimated from age',
      '7,500 x 1 x 1.055^35 = 48,854 in the year from 65',
      'then 5.5% a year, plus 2% of the base for each year of age past 65',
    ]);
  });

  it('step 4: need and have, the gap, the draw rate and its peek', () => {
    const bars = needHaveBars(T, 'today');
    expect(bars.map((b) => [b.label, b.value])).toEqual([
      ['Need', '$1,025,000'],
      ['Have', '$1,067,164'],
    ]);
    expect(bars[0].fraction).toBeCloseTo(2884209.0157 / 3002853.2741, 9);
    expect(bars[1].fraction).toBe(1);
    expect(gapLabel(T, 'today')).toBe('$42,164 over');
    expect(drawRateText(T)).toBe('draws 3.8% a year');
    expect(texts(drawRateLines(T))).toEqual([
      '41,000 x 1.03^35 = 115,368 a year at 65',
      '115,368 / 3,002,853 = 3.84% of the balance in the first year',
    ]);
    expect(texts(atRetirementLines(T, 'today'))).toEqual([
      '## Need at 65',
      '41,000 x 1.03^35 = 115,368 a year at 65',
      '115,368 / 4% = 2,884,209 need',
      '## Have at 65',
      "each year grows at the target-date fund's return for that age, 9.4% at 30 to 6.52% at 64",
      '25,000 + 1,220 a month for 35 years = 3,002,853 have',
      '## Over',
      '3,002,853 - 2,884,209 = 118,644 over',
      "## In today's dollars, at 3% inflation a year",
      '2,884,209 / 1.03^35 = 1,025,000 need',
      '3,002,853 / 1.03^35 = 1,067,164 have',
      '118,644 / 1.03^35 = 42,164 over',
    ]);
  });

  it('step 5: the headline, the wire, the What if rows and their peeks', () => {
    expect(resultHeadline(T)).toEqual({ count: '998 of 1,000', caption: 'runs still have money at 90', percent: '99.8%' });
    expect(planWireLabel(T, 'today')).toBe('$3,188 a month for 25 years');
    const rows = scenarioRows(T, 'today');
    expect(rows.map((r) => [r.id, r.label, r.percent])).toEqual([
      ['small-improvement', 'Retire at 58, save $500 more', '88.3%'],
      ['conservative-buffer', 'Spend $2,888 a month', '99.9%'],
    ]);
    expect(texts(rows[0].lines)).toEqual([
      'need at 58 $1,025,000',
      'have at 65 $1,445,548',
      'after tax $3,188 a month',
      'income for 32 years',
      '883 / 1,000 runs = 88.3%',
    ]);
    expect(texts(rows[1].lines)).toEqual([
      'need at 65 $922,500',
      'have at 65 $1,067,164',
      'after tax $2,888 a month',
      'income for 25 years',
      '999 / 1,000 runs = 99.9%',
    ]);
    expect(texts(resultLines(T, 'today'))).toEqual([
      '998 / 1,000 = 99.8%',
      'each run starts at 65 with 3,002,853',
      'and draws a return for each year to 90 (mean 6.4% to 5.8%, spread 8.05% to 6.84%),',
      "then takes that year's withdrawal; a run counts if the balance never reaches 0",
      "41,000 / 12 x (1 - 6.68%) = 3,188 a month after tax, today's dollars",
      'the tax rate is the 2026 federal tax on that income, over the income',
    ]);
  });

  it('no scenario label names a judgment', () => {
    for (const name of Object.keys(RETIREMENT_CASES)) {
      for (const row of scenarioRows(CASE(name), 'today')) {
        expect(row.label).not.toMatch(/conservative|enhanced|legacy|coast|safe|risk|should|recommend/i);
      }
    }
  });

  it('step 6: chart points and key points', () => {
    const points = chartPoints(T, 'today');
    expect(points).toHaveLength(61);
    expect(points[0]).toEqual({ age: 30, balance: 25000 });
    expect(points[35].balance).toBeCloseTo(1067164.2, 1);
    expect(keyPoints(T, 'today').map((p) => [p.id, p.age, p.label])).toEqual([
      ['retirement', 65, '65: stop saving, $1,067,164'],
      ['social-security', 67, '67: Social Security starts'],
      ['end', 90, '90: $1,064,710 left'],
    ]);
    expect(chartLabel(T, 'today')).toBe(
      "Balance by age in today's dollars: $25,000 at 30; 65: stop saving, $1,067,164; 67: Social Security starts; 90: $1,064,710 left"
    );
    expect(chartLabel(T, 'nominal')).toMatch(/^Balance by age in future dollars: \$25,000 at 30; 65: stop saving, \$3,002,853;/);
  });

  it('step 6: the year table and representative years', () => {
    const rows = yearRows(T, 'today');
    expect(rows[0]).toEqual({
      age: 30, phase: 'start', returnUsed: '', saved: '', incomeNeed: '', healthcare: '', socialSecurity: '', withdrawal: '', balance: '$25,000',
    });
    expect(rows[1]).toMatchObject({ age: 31, phase: 'saving', returnUsed: '9.4%', saved: '$14,640', withdrawal: '' });
    // The year from 65 to 66: its withdrawal in today's dollars is $41,000 + healthcare.
    expect(rows[36]).toMatchObject({
      age: 66, returnUsed: '6.4%', incomeNeed: '$41,000', healthcare: '$17,362', socialSecurity: '$0', withdrawal: '$58,362', balance: '$1,045,729',
    });
    expect(rows[38]).toMatchObject({ age: 68, socialSecurity: '$40,359', withdrawal: '$19,584' });
    expect(texts(yearLines(T, 'today'))).toEqual([
      'nominal dollars of each year; growth first, then the withdrawal',
      '## 30 to 31, first year saving, 9.4% return',
      '25,000 + 14,640 saved, grown monthly = 42,611 balance',
      '42,611 / 1.03^1 = 41,369 today',
      '## 65 to 66, first year spending, 6.4% return',
      '115,368 need + 48,854 healthcare - 0 Social Security = 164,222 withdrawal',
      '3,002,853 x 1.064 - 164,222 = 3,030,814 balance',
      '3,030,814 / 1.03^36 = 1,045,729 today',
      '## 67 to 68, first year with Social Security, 6.34% return',
      '122,394 need + 56,550 healthcare - 120,481 Social Security = 58,464 withdrawal',
      '3,052,476 x 1.0634 - 58,464 = 3,187,539 balance',
      '3,187,539 / 1.03^38 = 1,036,671 today',
      '## 89 to 90, last year, 5.8% return',
      '234,520 need + 261,347 healthcare - 230,854 Social Security = 265,014 withdrawal',
      '6,179,453 x 1.058 - 265,014 = 6,272,848 balance',
      '6,272,848 / 1.03^60 = 1,064,710 today',
    ]);
  });
});

describe('the drawing example, nominal dollars', () => {
  it('balances stay as the engine dated them; spending inflates to the retirement year', () => {
    expect(needHaveBars(T, 'nominal').map((b) => b.value)).toEqual(['$2,884,209', '$3,002,853']);
    expect(gapLabel(T, 'nominal')).toBe('$118,644 over');
    expect(planWireLabel(T, 'nominal')).toBe('$8,972 a month for 25 years');
    expect(scenarioRows(T, 'nominal').map((r) => r.label)).toEqual(['Retire at 58, save $500 more', 'Spend $8,125 a month']);
    expect(texts(scenarioLines(T, T.scenarios[1], 'nominal')).slice(0, 3)).toEqual([
      'need at 58 $2,345,126',
      'have at 65 $4,067,575',
      'after tax $7,295 a month',
    ]);
    expect(keyPoints(T, 'nominal').map((p) => p.label)).toEqual([
      '65: stop saving, $3,002,853',
      '67: Social Security starts',
      '90: $6,272,848 left',
    ]);
    expect(chartPoints(T, 'nominal')[60]).toEqual({ age: 90, balance: 6272847.904975104 });
  });

  it('the math adds no today\'s-dollars lines, and the monthly withdrawal gets its retirement-year figure', () => {
    expect(texts(atRetirementLines(T, 'nominal'))).toHaveLength(8);
    expect(texts(resultLines(T, 'nominal')).slice(-1)).toEqual(['3,188 x 1.03^35 = 8,972 a month at 65']);
    expect(texts(yearLines(T, 'nominal')).some((line) => line.endsWith('today'))).toBe(false);
    expect(yearRows(T, 'nominal')[36]).toMatchObject({ incomeNeed: '$115,368', healthcare: '$48,854', withdrawal: '$164,222' });
  });
});

describe('the drawing example with Social Security left out', () => {
  const off = traceOf({ ...EXAMPLE, includeSocialSecurity: false });

  it('the row says so, and no math line claims it', () => {
    expect(socialSecurityLabel(off)).toBe('not included');
    expect(texts(otherIncomeLines(off)).slice(0, 5)).toEqual([
      "## Social Security, not included, a year in today's dollars",
      '40,359 x 70% = 28,251 claimed at 62',
      '40,359 x 100% = 40,359 claimed at 67',
      '40,359 x 124% = 50,045 claimed at 70',
      'the plan leaves it out, so it offsets no withdrawal',
    ]);
    const years = texts(yearLines(off, 'today'));
    expect(years.some((line) => line.includes('Social Security'))).toBe(false);
    expect(years).toContain('115,368 need + 48,854 healthcare = 164,222 withdrawal');
    expect(keyPoints(off, 'today').map((p) => p.id)).toEqual(['retirement', 'depleted']);
    expect(resultHeadline(off)).toEqual({ count: '272 of 1,000', caption: 'runs still have money at 90', percent: '27.2%' });
  });

  it('with it counted the label and lines are the ones above', () => {
    expect(socialSecurityLabel(T)).toBe('$40,359 a year from 67');
  });
});

describe('other plans', () => {
  it('falling short: the short label, the math and the money running out', () => {
    const t = CASE('fallingTdf');
    expect(gapLabel(t, 'today')).toBe('$539,244 short');
    const lines = atRetirementLines(t, 'today');
    expect(texts(lines).slice(6)).toEqual([
      '## Short',
      '1,964,006 - 930,758 = 1,033,248 short',
      "## In today's dollars, at 3% inflation a year",
      '1,964,006 / 1.03^22 = 1,025,000 need',
      '930,758 / 1.03^22 = 485,756 have',
      '1,033,248 / 1.03^22 = 539,244 short',
    ]);
    expect(lines[7]).toMatchObject({ tone: 'warning' });
    expect(scenarioRows(t, 'today').map((r) => [r.label, r.percent])).toEqual([
      ['Retire at 75', '100%'],
      ['Spend $1,591 a month', '100%'],
      ['Retire at 73, save $500 more', '100%'],
      ['Save $1,475 more', '99.4%'],
    ]);
    expect(keyPoints(t, 'today').map((p) => p.label)).toEqual([
      '62: stop saving, $485,756',
      '67: Social Security starts',
      '86: money runs out',
    ]);
    const years = yearLines(t, 'today');
    expect(texts(years)).toContain('## 85 to 86, the money runs out, 5.8% return');
    expect(texts(years)).toContain('max(0, 41,264 x 1.058 - 119,253) = 0 balance');
  });

  it('a custom plan prints the two parts of the projection; the key points sort by age', () => {
    const t = CASE('runsOut');
    expect(texts(atRetirementLines(t, 'nominal')).slice(3, 7)).toEqual([
      '## Have at 60',
      "20,000 x 1.08^10 = 43,178 from today's balance",
      '300 a month for 10 years at 8% = 54,037 from saving',
      '43,178 + 54,037 = 97,216 have',
    ]);
    expect(keyPoints(t, 'today').map((p) => [p.id, p.age])).toEqual([
      ['retirement', 60],
      ['depleted', 61],
      ['social-security', 70],
    ]);
    expect(texts(resultLines(t, 'today'))[2]).toBe('and draws a return for each year to 95 (mean 6%, spread 15%),');
    expect(resultHeadline(t)).toEqual({ count: '0 of 1,000', caption: 'runs still have money at 95', percent: '0%' });
  });

  it('a year-start part, an entered tax rate, saving less', () => {
    const t = CASE('exceedingYearStart');
    expect(texts(todayLines(t))).toEqual([
      '2,500 x 12 = 30,000 saved a year',
      'of which 12,000 at the start of each year, 1,500 at the end of each month',
    ]);
    expect(texts(atRetirementLines(t, 'nominal'))[5]).toMatch(/^1,500 a month and 12,000 each year start for 30 years at 8% = /);
    expect(texts(resultLines(t, 'today')).slice(-2)).toEqual([
      "41,000 / 12 x (1 - 12%) = 3,007 a month after tax, today's dollars",
      'the tax rate is the one entered',
    ]);
    expect(scenarioRows(t, 'today').map((r) => r.label)).toEqual(['Retire at 60', 'Spend $2,405 a month', 'Save $1,250 less']);
  });

  it('spending more; Social Security claimed before retirement', () => {
    const t = CASE('exceedingShortHorizon');
    expect(scenarioRows(t, 'today').map((r) => r.label)).toEqual([
      'Spend $4,112 a month',
      'Spend $2,728 a month',
      'Save $1,500 less',
    ]);
    expect(socialSecurityChips(t)[0]).toEqual({ age: 62, label: '62: $25,200', selected: true });
    expect(keyPoints(t, 'today').map((p) => p.id)).toEqual(['retirement', 'end']);
  });

  it('healthcare from the visitor\'s figure, starting past 65', () => {
    const t = CASE('ssAtRetirement');
    expect(healthcareLabel(t)).toBe('$6,000 a year');
    expect(texts(otherIncomeLines(t))).toContain('## Healthcare, your own figure');
    expect(texts(otherIncomeLines(t))).toContain('6,000 x 1 x 1.055^37 x (1 + 2 x 2%) = 45,240 in the year from 67');
  });

  it('a claiming age that is not offered gets its own line', () => {
    const t = traceOf({ ...EXAMPLE, socialSecurityAge: 65 });
    expect(socialSecurityChips(t).some((chip) => chip.selected)).toBe(false);
    expect(texts(otherIncomeLines(t))).toContain('40,359 x 86.67% = 34,978 claimed at 65 (this plan)');
  });

  it('nothing saved: nothing to draw from', () => {
    const t = CASE('nothingSaved');
    expect(drawRateText(t)).toBe('nothing to draw from');
    expect(texts(drawRateLines(t))).toEqual(['41,000 x 1.03^35 = 115,368 a year at 65', 'no balance at 65 to draw it from']);
  });

  it('a plan that ends at retirement: no spending years', () => {
    const t = CASE('noSpendingYears');
    expect(yearsLabel(t)).toBe('35 years saving, 0 years spending');
    expect(keyPoints(t, 'today').map((p) => p.id)).toEqual(['retirement']);
    expect(texts(resultLines(t, 'today'))[1]).toBe('no spending years, so every run counts');
    expect(texts(otherIncomeLines(t))).not.toContain('in the year from 65');
    expect(texts(yearLines(t, 'today')).filter((line) => line.startsWith('##'))).toEqual([
      '## 30 to 31, first year saving, 9.4% return',
      '## 64 to 65, last year, 6.52% return',
    ]);
    expect(texts(yearLines(t, 'today'))).toHaveLength(7);
  });

  it('a one-year span reads "1 year"; a scenario that changes nothing names its retirement age', () => {
    const t = traceOf({ ...EXAMPLE, startingAge: 64, lifeExpectancy: 66 });
    expect(yearsLabel(t)).toBe('1 year saving, 1 year spending');
    const same = { ...T.scenarios[1], changes: [], retirementAge: 65 };
    expect(scenarioLabel(T, same, 'today')).toBe('Retire at 65');
  });
});

describe('save more or less', () => {
  it('the wire under About you', () => {
    expect(monthlyLabel(T)).toBe('$1,220 a month');
  });

  it('the plan, then one chip per rerun with its share of runs', () => {
    const options = saveMoreOptions(T, 'today');
    expect(options.map((o) => [o.delta, o.chip, o.monthly])).toEqual([
      [0, '', 1220],
      [-1000, '-$1,000: 0.1%', 220],
      [-500, '-$500: 81.8%', 720],
      [100, '+$100: 99.9%', 1320],
      [200, '+$200: 99.9%', 1420],
      [500, '+$500: 100%', 1720],
      [1000, '+$1,000: 100%', 2220],
    ]);
  });

  it('the plan option repeats steps 4 and 5', () => {
    const [plan] = saveMoreOptions(T, 'today');
    expect(plan.bars).toEqual(needHaveBars(T, 'today'));
    expect(plan.headline).toEqual(resultHeadline(T));
  });

  it('+$500: the need is the plan\'s, the have and the runs its own', () => {
    const more = saveMoreOptions(T, 'today')[5];
    // 4,067,574.63 / 1.03^35 = 1,445,548 today; the need stays 2,884,209 / 1.03^35 = 1,025,000.
    expect(more.bars.map((b) => b.value)).toEqual(['$1,025,000', '$1,445,548']);
    expect(more.bars[1].fraction).toBe(1);
    expect(more.bars[0].fraction).toBeCloseTo(2884209.0157 / 4067574.6309, 9);
    expect(more.headline).toEqual({ count: '1,000 of 1,000', caption: 'runs still have money at 90', percent: '100%' });
    expect(texts(more.lines)).toEqual([
      '1,720 x 12 = 20,640 saved a year',
      '## Have at 65',
      "each year grows at the target-date fund's return for that age, 9.4% at 30 to 6.52% at 64",
      '25,000 + 1,720 a month for 35 years = 4,067,575 have',
      '1,000 / 1,000 = 100%',
    ]);
  });

  it('future dollars: the bars in the retirement year\'s dollars', () => {
    const more = saveMoreOptions(T, 'nominal')[5];
    expect(more.bars.map((b) => b.value)).toEqual(['$2,884,209', '$4,067,575']);
  });

  it('custom returns and a yearly part: the two-part projection on the rerun saving', () => {
    const less = saveMoreOptions(CASE('exceedingYearStart'), 'today')[1];
    expect(less.chip).toBe('-$1,000: 99.7%');
    expect(texts(less.lines).slice(0, 2)).toEqual([
      '1,500 x 12 = 18,000 saved a year',
      'of which 12,000 at the start of each year, 500 at the end of each month',
    ]);
    const custom = saveMoreOptions(CASE('fallingCustom'), 'today')[1];
    expect(texts(custom.lines)[2]).toMatch(/^80,000 x 1\.\d+\^20 = [\d,]+ from today's balance$/);
    expect(texts(custom.lines)[3]).toMatch(/^300 a month for 20 years at [\d.]+% = [\d,]+ from saving$/);
    expect(texts(custom.lines)[4]).toMatch(/ = 543,576 have$/);
    expect(custom.headline.count).toBe('0 of 1,000');
  });
});
