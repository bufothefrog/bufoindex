/**
 * The paycheck page's lines, read from the engine's trace. The artboard
 * example (bi-weekly $4,000 gross, $2,550 take-home, 50% match up to 6%,
 * 4% in, HSA, Roth IRA $200 a month) is worked by hand in
 * test/lib/calculations/paycheckTrace.test.ts; every string here is exact.
 */

import { describe, expect, it } from 'vitest';
import { calculateOptimalAllocation } from '@/lib/calculations/core';
import type { AllocationResult } from '@/lib/types';
import {
  differenceText,
  dollars,
  leftText,
  mathRate,
  money,
  noteRows,
  orderMathLines,
  orderRows,
  payLines,
  placedLabel,
  planMathLines,
  dollarChange,
  detailOf,
  planText,
  rate,
  resultLines,
  rowTag,
  signedDollars,
  signedMoney,
  spendingLines,
  stepLines,
  takeHomeLabel,
  tenYearLines,
  tenYearRows,
  toPlaceLabel,
  type TraceLine,
} from '@/lib/calculators/paycheck/traceLines';
import { CARD_24, EXAMPLE, PAYCHECK_CASES, exampleWith } from '../../calculations/fixtures/paycheckCases';

/** A line as the page prints it, for compact assertions. */
function text(line: TraceLine): string {
  if (typeof line === 'string') return line;
  if ('heading' in line) return `# ${line.heading}`;
  if ('note' in line) return line.note;
  const joiner = line.equals === false ? ' ' : ' = ';
  return `${line.expression}${joiner}${line.result}${line.after ? ` ${line.after}` : ''}`;
}
const texts = (lines: readonly TraceLine[]) => lines.map(text);

const run = (inputs = EXAMPLE): AllocationResult => calculateOptimalAllocation(inputs);

describe('number formats', () => {
  it('rounds for display, ASCII signs only', () => {
    expect(money(1384.6153)).toBe('$1,384.62');
    expect(money(3000)).toBe('$3,000');
    expect(dollars(1026.92)).toBe('$1,027');
    expect(signedDollars(424794.43)).toBe('+$424,794');
    expect(signedDollars(-12.6)).toBe('-$13');
    expect(signedDollars(0.2)).toBe('$0');
    expect(signedMoney(-357.6923)).toBe('-$357.69');
    expect(signedMoney(0.001)).toBe('$0');
    expect(rate(0.2053846)).toBe('20.5%');
    expect(mathRate(0.3895)).toBe('38.95%');
  });
});

describe('the artboard example', () => {
  const result = run();
  const { trace } = result;

  it('steps 1 and 2: the wire labels and the math', () => {
    expect(takeHomeLabel(trace)).toBe('$2,550');
    expect(texts(payLines(trace))).toEqual([
      '$4,000 - $160 pre-tax 401(k) - $1,290 taxes = $2,550 take-home',
      '$1,290 / $3,840 taxable = 33.59% effective rate',
      'employer match $80 on top of pay',
    ]);
    expect(toPlaceLabel(trace)).toBe('$2,550 - $1,385 - $138 = $1,027');
    expect(texts(spendingLines(trace))).toEqual([
      '$3,000 x 12 / 26 = $1,384.62 bills',
      '$300 x 12 / 26 = $138.46 fun',
      '$2,550 - $1,384.62 - $138.46 = $1,026.92 to place',
    ]);
  });

  it('step 4: six rows with tags, figures and peeks', () => {
    const rows = orderRows(result);
    expect(rows.map((r) => [r.tagText, r.label, r.figure])).toEqual([
      ['Short', '401(k) match', '$80'],
      ['None', 'Debt above 7%', null],
      ['Full', 'Emergency fund', '$9,000'],
      ['Open', 'HSA', '$169'],
      ['Open', 'Roth IRA', '$196'],
      ['Open', '401(k)', '$582'],
    ]);
    expect(rows.map((r) => r.tag)).toEqual(['short', 'none', 'full', 'open', 'open', 'open']);
    expect(rows[0].noteIds).toEqual(['missed-employer-match']);
    expect(rows.map((r) => texts(r.lines))).toEqual([
      [
        '6% x $104,000 = $6,240 a year matched',
        '4% x $104,000 = $4,160 a year put in',
        '($6,240 - $4,160) / 26 = $80 a paycheck short',
        'Missed Employer Match $1,040 a year',
      ],
      ['no debt above 7%'],
      ['3 months x $3,000 = $9,000 target', 'held $9,000'],
      [
        'individual limit $4,400 a year',
        '$4,400 - $0 employer - $0 x 12 = $4,400 room a year',
        '$4,400 / 26 = $169.23 a paycheck',
      ],
      ['IRA limit $7,500 a year', '$7,500 - $200 x 12 = $5,100 room a year', '$5,100 / 26 = $196.15 a paycheck'],
      [
        '402(g) limit $24,500 a year',
        '$24,500 - $4,160 - $2,080 match step = $18,260 room a year',
        '$18,260 / 26 = $702.31 a paycheck',
        'min($702.31, $581.54 cash) = $581.54',
      ],
    ]);
    const math = texts(orderMathLines(rows));
    expect(math[0]).toBe('# 401(k) match  Short  $80');
    expect(math).toContain('# Debt above 7%  None');
  });

  it('step 5: four result lines, what is left, the wire and the copy text', () => {
    const lines = resultLines(result);
    expect(lines.map((l) => [l.title, l.change, l.amount, l.detail])).toEqual([
      ['401(k)', '4% -> 6%', '$80', 'adds $40 match'],
      ['HSA', null, '$169', null],
      ['Roth IRA', null, '$196', '$92 -> $288'],
      ['401(k)', '6% -> 20.5%', '$582', null],
    ]);
    expect(lines.map((l) => l.id)).toEqual(result.allocations.map((a) => a.id));
    expect(lines.map((l) => texts(l.lines))).toEqual([
      ['short of the full match $80', '50% x $80 = $40 match', '$80 x 31.3% = $25.04 tax saved'],
      ['$4,400 / 26 = $169.23 to the limit', '$169.23 x 38.95% = $65.92 tax saved'],
      ['$5,100 / 26 = $196.15 to the limit', 'after-tax: no tax saved now'],
      ['min($702.31, $581.54 cash) = $581.54', '$581.54 x 50% pre-tax x 31.3% = $91.01 tax saved'],
    ]);
    expect(leftText(trace)).toBe('$0 left');
    expect(placedLabel(trace)).toBe('$1,027 a paycheck');
    expect(planText(lines, trace)).toBe(
      [
        'Each paycheck: $1,027 to place',
        '401(k) 4% -> 6%: $80 (adds $40 match)',
        'HSA: $169',
        'Roth IRA: $196 ($92 -> $288)',
        '401(k) 6% -> 20.5%: $582',
        '$0 left',
      ].join('\n')
    );
    const math = texts(planMathLines(lines, trace));
    expect(math[0]).toBe('# 401(k)  4% -> 6%  $80');
    expect(math[math.length - 1]).toBe('# $0 left');
  });

  it('the small line: a dollar change unless it starts from $0, then the consequence, joined by ", "', () => {
    expect(dollarChange(92, 288)).toBe('$92 -> $288');
    expect(dollarChange(0, 169)).toBeNull();
    expect(detailOf('$92 -> $288', 'adds $40 match')).toBe('$92 -> $288, adds $40 match');
    expect(detailOf(null, 'adds $40 match')).toBe('adds $40 match');
    expect(detailOf('$92 -> $288', null)).toBe('$92 -> $288');
    expect(detailOf(null, null)).toBeNull();
  });

  it('step 6: today against this plan', () => {
    expect(tenYearRows(trace).map((r) => [r.label, r.value])).toEqual([
      ['Today', '$193,889'],
      ['This plan', '$618,683'],
    ]);
    expect(tenYearRows(trace)[1].fraction).toBe(1);
    expect(tenYearRows(trace)[0].fraction).toBeCloseTo(193889.06 / 618683.49, 6);
    expect(differenceText(trace)).toBe('+$424,794');
    expect(texts(tenYearLines(trace))).toEqual([
      '10 years, invested at 7% a year, cash at 4%',
      'starting net worth, both $34,000',
      'today: $4,160 401(k) + $2,080 match + 10% x $26,700 left over = $8,910 a year',
      'plan: $4,160 401(k) + $3,120 match + $4,731.12 tax saved + $26,700 placed = $38,711.12 a year',
      '$618,683.49 - $193,889.06 = +$424,794.43',
    ]);
  });

  it("step 6 in today's dollars: each balance over 1.03^10, the bars unchanged", () => {
    const today = { mode: 'today' as const, inflationRate: 0.03 };
    expect(tenYearRows(trace, today).map((r) => [r.label, r.value])).toEqual([
      ['Today', '$144,272'],
      ['This plan', '$460,359'],
    ]);
    expect(tenYearRows(trace, today).map((r) => r.fraction)).toEqual(tenYearRows(trace).map((r) => r.fraction));
    expect(differenceText(trace, today)).toBe('+$316,087');
    expect(texts(tenYearLines(trace, today)).slice(5)).toEqual([
      "in today's dollars, at 3% inflation a year:",
      '$193,889.06 / (1 + 3%)^10 = $144,271.67 today',
      '$618,683.49 / (1 + 3%)^10 = $460,358.62 this plan',
      '$460,358.62 - $144,271.67 = +$316,086.95',
    ]);
    expect(tenYearLines(trace, { mode: 'nominal', inflationRate: 0.03 })).toEqual(tenYearLines(trace));
  });
});

describe('other situations', () => {
  it('high-interest debt: the card row, its result line and the debt stream', () => {
    const result = run(PAYCHECK_CASES.highInterestDebt);
    const rows = orderRows(result);
    expect(rows.map((r) => [r.tagText, r.label, r.figure])).toEqual([
      ['Short', '401(k) match', '$80'],
      ['Short', 'Debt above 7%', '$947'],
      ['Full', 'Emergency fund', null],
      ['Open', 'HSA', null],
      ['Open', 'Roth IRA', null],
      ['Open', '401(k)', null],
    ]);
    expect(texts(rows[1].lines)).toEqual([
      'Card at 24% $5,000 balance',
      '$150 x 12 / 26 = $69.23 minimum a paycheck',
      '$5,000 - $69.23 = $4,930.77 room for extra',
      'min($4,930.77, $946.92 cash) = $946.92',
    ]);
    expect(texts(rows[2].lines)).toEqual(['not reached: no money left to place']);
    const [, card] = resultLines(result);
    expect([card.title, card.change, card.amount, card.detail]).toEqual([
      'Card',
      null,
      '$947',
      'avoids up to $1,200 interest a year',
    ]);
    expect(texts(card.lines)[1]).toBe('min($946.92 x 26 x 24% x 0.5, $1,200) = $1,200 interest a year');
    expect(texts(tenYearLines(result.trace))).toContain('of which debt paid $24,620 at 24%');
  });

  it('a debt small enough to clear: the room bound the payment', () => {
    const result = run(exampleWith({ debts: [{ ...CARD_24, balance: 500 }] }));
    const card = resultLines(result).find((l) => l.stepId === 'high-interest-debt')!;
    expect(texts(card.lines)[0]).toBe('$500 - $69.23 minimum = $430.77 the rest of the balance');
  });

  it('emergency fund short, and one paycheck from the target', () => {
    const short = run(PAYCHECK_CASES.emergencyShort);
    const row = orderRows(short).find((r) => r.id === 'emergency-full')!;
    expect(texts(row.lines)).toEqual([
      '6 months x $3,000 = $18,000 target',
      'held $2,000',
      '$18,000 - $2,000 = $16,000 to go',
      'min($16,000, $946.92 cash) = $946.92',
      'Low Emergency Fund APY $60 a year',
    ]);
    const line = resultLines(short).find((l) => l.stepId === 'emergency-full')!;
    expect(line.detail).toBeNull();
    expect(texts(line.lines)).toEqual(['min($16,000, $946.92 cash) = $946.92', 'held at 1% APY']);
    expect(texts(tenYearLines(short.trace))).toContain('of which cash $24,620 at 1%');

    const close = run(exampleWith({ preferences: { currentEmergencyFund: 8500 } }));
    const closing = resultLines(close).find((l) => l.stepId === 'emergency-full')!;
    expect(closing.detail).toBe('reaches $9,000');
    expect(texts(closing.lines)[0]).toBe('$9,000 - $8,500 = $500 to the target');
  });

  it('expenses above take-home: a negative wire and nothing to place', () => {
    const result = run(PAYCHECK_CASES.incomeShortfall);
    const { trace } = result;
    expect(toPlaceLabel(trace)).toBe('$2,550 - $2,769 - $138 = -$358, $0 to place');
    const last = spendingLines(trace)[2];
    expect(text(last)).toBe('$2,550 - $2,769.23 - $138.46 = -$357.69 ($0 to place)');
    expect(typeof last !== 'string' && 'tone' in last && last.tone).toBe('warning');
    expect(resultLines(result)).toEqual([]);
    expect(planText([], trace)).toBe('Nothing to place this paycheck.');
    expect(texts(orderRows(result)[0].lines)).toEqual([
      'not reached: no money left to place',
      'Missed Employer Match $1,040 a year',
    ]);
    expect(differenceText(trace)).toBe('$0');
  });

  it('no 401(k): no deferral term, no match line, both 401(k) rows say so', () => {
    const result = run(PAYCHECK_CASES.no401k);
    expect(texts(payLines(result.trace))).toEqual([
      '$4,000 - $1,450 taxes = $2,550 take-home',
      '$1,450 / $4,000 taxable = 36.25% effective rate',
    ]);
    const rows = orderRows(result);
    expect(rows.map((r) => r.label)).toEqual([
      '401(k) match',
      'Debt above 7%',
      'Emergency fund',
      'HSA',
      'Roth IRA',
      '401(k)',
      'Taxable',
    ]);
    expect(texts(rows[0].lines)).toEqual(['no 401(k) match on file']);
    expect(texts(rows[5].lines)).toEqual(['no 401(k) on file']);
    expect(texts(rows[3].lines)[0]).toBe('$8,750 family + $1,000 catch-up = $9,750 limit a year');
    expect(texts(rows[6].lines)).toEqual(['cash left $451.92']);
    expect(resultLines(result).map((l) => [l.title, l.change, l.amount])).toEqual([
      ['HSA', null, '$290'],
      ['Roth IRA', null, '$285'],
      ['Taxable', null, '$452'],
    ]);
  });

  it('high earner: full match, Roth IRA over the income limit, after-tax 401(k)', () => {
    const result = run(PAYCHECK_CASES.highEarnerMega);
    const rows = orderRows(result);
    const byId = Object.fromEntries(rows.map((r) => [r.id, r]));
    expect(byId['employer-match'].tagText).toBe('Full');
    expect(texts(byId['employer-match'].lines)[2]).toBe('full match');
    expect(texts(byId['roth-ira'].lines)).toEqual(['income $312,000 over $252,000 phase-out end']);
    expect(texts(byId['mega-backdoor'].lines)).toEqual([
      '415(c) limit $83,250 a year',
      '$83,250 - $31,200 - $9,360 match - $4,550 earlier = $38,140 room a year',
      '$38,140 / 26 = $1,466.92 a paycheck',
    ]);
    expect(resultLines(result).map((l) => [l.title, l.change, l.amount])).toEqual([
      ['HSA', null, '$208'],
      ['Traditional 401(k)', '10% -> 11.5%', '$175'],
      ['After-tax 401(k)', null, '$1,467'],
      ['Taxable', null, '$1,320'],
    ]);
    expect(texts(resultLines(result)[2].lines)[1]).toBe('converted to Roth: no tax saved now');
  });

  it('the phase-out, the at-limit steps, a $0 target and a Roth deferral', () => {
    const phase = orderRows(run(PAYCHECK_CASES.weeklySplitPhaseout)).find((r) => r.id === 'roth-ira')!;
    expect(texts(phase.lines)[0]).toBe('floor($8,600 x (1 - 20%)) = $6,880 limit in the phase-out');
    expect(texts(payLines(run(PAYCHECK_CASES.weeklySplitPhaseout).trace))[0]).toBe(
      '$3,000 - $90 pre-tax 401(k) - $90 Roth 401(k) - $920 taxes = $1,900 take-home'
    );

    const maxed = orderRows(run(PAYCHECK_CASES.semiMonthlyMaxed));
    expect(maxed.filter((r) => r.tagText === 'Full').map((r) => r.label)).toEqual([
      '401(k) match',
      'Emergency fund',
      'HSA',
      'Roth IRA',
      '401(k)',
    ]);
    for (const id of ['hsa-max', 'roth-ira', 'additional-401k']) {
      expect(texts(maxed.find((r) => r.id === id)!.lines)).toContain('at the limit');
    }

    const zero = orderRows(run(PAYCHECK_CASES.zeroExpensesFunInverted)).find((r) => r.id === 'emergency-full')!;
    expect(texts(zero.lines)).toEqual(['no target: expenses or months are 0']);

    const roth = resultLines(run(PAYCHECK_CASES.rothMatchRoth401k))[0];
    expect([roth.change, roth.detail]).toEqual(['2% -> 6%', 'adds $80 match']);
    expect(texts(roth.lines)[2]).toBe('after-tax: no tax saved now');
    expect(texts(orderRows(run(PAYCHECK_CASES.rothMatchRoth401k)).find((r) => r.id === 'roth-ira')!.lines)).toEqual([
      'not reached: no money left to place',
      'Traditional vs Roth Strategy',
    ]);
  });

  it('little cash: a partial match, steps under their minimums, Traditional preferred', () => {
    // 30 dollars to place: 1,553.08 take-home - 1,384.62 - 138.46.
    const thin = run(exampleWith({ income: { netPaycheck: 1553.08 } }));
    const match = resultLines(thin)[0];
    // 4% + 30 / 4,000 = 4.75%; the match on 30 is 15.
    expect([match.change, match.amount, match.detail]).toEqual(['4% -> 4.8%', '$30', 'adds $15 match']);
    expect(texts(match.lines)[0]).toBe('min($80, $30 cash) = $30');

    // 30 left after the match and the HSA.
    const small = run(exampleWith({ income: { netPaycheck: 1802.31 } }));
    const rows = orderRows(small);
    expect(texts(rows.find((r) => r.id === 'roth-ira')!.lines)).toContain('under the $50 minimum');
    expect(texts(rows.find((r) => r.id === 'additional-401k')!.lines)).toContain('under the $50 minimum');

    const peak = run(exampleWith({ taxes: { federalBracket: 0.32 }, preferences: { isPeakEarnings: true } }));
    expect(texts(orderRows(peak).find((r) => r.id === 'roth-ira')!.lines)).toContain('Traditional preferred at this bracket');
  });

  it('the after-tax 401(k) under its minimum, out of room, or below the income floor', () => {
    const megaRow = (inputs: typeof EXAMPLE) => {
      const result = run(inputs);
      const step = result.trace.steps.find((s) => s.id === 'mega-backdoor')!;
      return texts(stepLines(result, step));
    };
    const base = PAYCHECK_CASES.highEarnerMega;
    expect(megaRow({ ...base, income: { ...base.income, netPaycheck: 4293.46 } })).toContain('under the $100 minimum');
    expect(
      megaRow({ ...base, benefits: { ...base.benefits, employer401k: { ...base.benefits.employer401k, currentContribution: 0.3 } } })
    ).toContain('at the limit');
    expect(
      megaRow(exampleWith({ employer401k: { afterTaxAvailable: true }, preferences: { necessaryExpenses: 0, currentEmergencyFund: 0 } }))
    ).toEqual([
      'income $104,000 under $168,000',
    ]);
    expect(megaRow(EXAMPLE)).toEqual(['not reached: no money left to place']);
    expect(megaRow(exampleWith({ preferences: { necessaryExpenses: 0, currentEmergencyFund: 0 } }))).toEqual([
      'no after-tax 401(k)',
    ]);
  });
});

describe('row tags follow what the engine did', () => {
  const tagOf = (result: AllocationResult, id: string) => orderRows(result).find((r) => r.id === id)!.tagText;

  it('takes the tag from the skip reason before the status rule', () => {
    expect(rowTag({ state: 'open', skipReason: 'not-available' })).toEqual({ tag: 'none', text: 'None' });
    expect(rowTag({ state: 'urgent', skipReason: 'income' })).toEqual({ tag: 'none', text: 'None' });
    expect(rowTag({ state: 'open', skipReason: 'no-room' })).toEqual({ tag: 'full', text: 'Full' });
    expect(rowTag({ state: 'open', skipReason: 'no-target' })).toEqual({ tag: 'full', text: 'Full' });
    expect(rowTag({ state: 'urgent', skipReason: 'below-minimum' })).toEqual({ tag: 'short', text: 'Short' });
    expect(rowTag({ state: 'open', skipReason: 'traditional-preferred' })).toEqual({ tag: 'open', text: 'Open' });
    expect(rowTag({ state: 'complete', skipReason: null })).toEqual({ tag: 'full', text: 'Full' });
    expect(rowTag({ state: 'not-applicable', skipReason: null })).toEqual({ tag: 'none', text: 'None' });
  });

  it('no 401(k): the extra 401(k) step is None, not Open', () => {
    // The status rule says open; the engine skipped the step: no plan.
    expect(tagOf(run(PAYCHECK_CASES.no401k), 'additional-401k')).toBe('None');
  });

  it('income over the phase-out: the Roth IRA is None, not Open', () => {
    expect(tagOf(run(PAYCHECK_CASES.highEarnerMega), 'roth-ira')).toBe('None');
  });

  it('a $0 emergency target: Full, not Open', () => {
    expect(tagOf(run(PAYCHECK_CASES.zeroExpensesFunInverted), 'emergency-full')).toBe('Full');
  });
});

describe('notes that belong to no step', () => {
  it('low-interest debt: one Note row after the steps, with its yearly cost', () => {
    const result = run(PAYCHECK_CASES.highInterestDebt);
    const rows = noteRows(result);
    expect(rows.map((r) => [r.tagText, r.tag, r.label, r.figure, r.noteIds])).toEqual([
      ['Note', 'note', 'Low-Interest Debt Prepayment', '$24 a year', ['low-interest-debt-prepayment']],
    ]);
    expect(texts(rows[0].lines)).toEqual(['Low-Interest Debt Prepayment $24 a year']);
  });

  it('none in the example', () => {
    expect(noteRows(run())).toEqual([]);
  });
});

describe('plain ASCII everywhere', () => {
  it('every string the formatter returns, for every case', () => {
    for (const inputs of Object.values(PAYCHECK_CASES)) {
      const result = run(inputs);
      const { trace } = result;
      const rows = orderRows(result);
      const lines = resultLines(result);
      const all = JSON.stringify([
        takeHomeLabel(trace),
        payLines(trace),
        toPlaceLabel(trace),
        spendingLines(trace),
        rows,
        orderMathLines(rows),
        lines,
        planMathLines(lines, trace),
        planText(lines, trace),
        leftText(trace),
        placedLabel(trace),
        tenYearRows(trace),
        differenceText(trace),
        tenYearLines(trace),
        tenYearLines(trace, { mode: 'today', inflationRate: 0.03 }),
        noteRows(result),
      ]);
      expect(all).toMatch(/^[\x20-\x7e]*$/);
      expect(all).not.toMatch(/\byou should\b/i);
    }
  });
});
