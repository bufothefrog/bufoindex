/**
 * The paycheck engine's trace (PaycheckTrace in lib/calculations/paycheckTrace.ts):
 * the numbers one run used, recorded where the engine computes them. Every
 * figure below is hand-checked; the comments show the arithmetic.
 */

import { describe, expect, it } from 'vitest';
import { calculateOptimalAllocation, updateLegacyIncomeFields } from '@/lib/calculations/core';
import {
  traceAdditional401k,
  traceEmergencyFundCompletion,
  traceEmployerMatch,
  traceHighInterestDebt,
  traceHSAOptimal,
  traceMegaBackdoorRoth,
  traceRothIRA,
  traceTaxableInvestment,
} from '@/lib/calculations/optimization';
import type { PaycheckStepFigures, PaycheckTrace, PaycheckTraceStep } from '@/lib/calculations/paycheckTrace';
import { PAYCHECK_STEP_IDS, stepCondition, type PaycheckStepId } from '@/lib/calculations/stepStatus';
import { calculateStepStatus } from '@/lib/utils/stepStatusUtils';
import { FINANCIAL_STEPS } from '@/lib/constants/financialSteps';
import { CARD_24, EXAMPLE, PAYCHECK_CASES, exampleWith } from './fixtures/paycheckCases';

function step(trace: PaycheckTrace, id: PaycheckStepId): PaycheckTraceStep {
  const found = trace.steps.find((s) => s.id === id);
  if (!found) throw new Error(`no step ${id}`);
  return found;
}

function figures<K extends PaycheckStepFigures['kind']>(
  trace: PaycheckTrace,
  id: K
): Extract<PaycheckStepFigures, { kind: K }> {
  const f = step(trace, id).figures;
  if (!f || f.kind !== id) throw new Error(`no figures for ${id}`);
  return f as Extract<PaycheckStepFigures, { kind: K }>;
}

describe('trace: the artboard example (bi-weekly, $4,000 gross, $2,550 take-home)', () => {
  const result = calculateOptimalAllocation(EXAMPLE);
  const { trace } = result;

  it('records the pay breakdown', () => {
    expect(trace.pay).toEqual({
      gross: 4000,
      net: 2550,
      traditional: 160, // 4,000 x 4%
      roth: 0,
      residualTaxes: 1290, // 4,000 - 160 - 2,550
      taxable: 3840, // 4,000 - 160
      effectiveRate: 1290 / 3840, // 33.6%
      match: 80, // min(160, 4,000 x 6%) x 50%
    });
  });

  it('records the period conversion and the money to place', () => {
    expect(trace.frequency).toBe('bi-weekly');
    expect(trace.periodsPerYear).toBe(26);
    expect(trace.necessary.monthly).toBe(3000);
    expect(trace.necessary.perPaycheck).toBeCloseTo(1384.6154, 4); // 3,000 x 12 / 26
    expect(trace.funMoney.monthly).toBe(300);
    expect(trace.funMoney.perPaycheck).toBeCloseTo(138.4615, 4); // 300 x 12 / 26
    expect(trace.toPlaceBeforeClamp).toBeCloseTo(1026.9231, 4); // 2,550 - 1,384.62 - 138.46
    expect(trace.toPlace).toBe(trace.toPlaceBeforeClamp);
  });

  it('lists all eight steps in the engine order, with their status', () => {
    expect(trace.steps.map((s) => s.id)).toEqual([...PAYCHECK_STEP_IDS]);
    expect(trace.steps.map((s) => s.state)).toEqual([
      'urgent', // 4% < 6% matched
      'not-applicable', // no debt above 7%
      'complete', // $9,000 held of 3 x $3,000
      'open',
      'open',
      'open',
      'not-applicable', // no after-tax 401(k)
      'open',
    ]);
  });

  it('chains the cash from step to step and links each allocation', () => {
    const shown = trace.steps.map((s) => [s.id, s.ran, s.allocationIndex, s.binding, s.skipReason]);
    expect(shown).toEqual([
      ['employer-match', true, 0, 'room', null],
      ['high-interest-debt', true, null, null, 'not-available'],
      ['emergency-full', true, null, null, 'no-room'],
      ['hsa-max', true, 1, 'room', null],
      ['roth-ira', true, 2, 'room', null],
      ['additional-401k', true, 3, 'cash', null],
      ['mega-backdoor', false, null, null, null],
      ['taxable-investment', false, null, null, null],
    ]);
    for (let i = 1; i < trace.steps.length; i++) {
      expect(trace.steps[i].cashBefore).toBe(trace.steps[i - 1].cashAfter);
    }
    for (const s of trace.steps) {
      const amount = s.allocationIndex === null ? 0 : result.allocations[s.allocationIndex].amount;
      expect(s.cashBefore - s.cashAfter).toBeCloseTo(amount, 9);
    }
    expect(step(trace, 'employer-match').cashBefore).toBeCloseTo(1026.9231, 4);
    expect(step(trace, 'additional-401k').cashBefore).toBeCloseTo(581.5385, 4); // 1,026.92 - 80 - 169.23 - 196.15
    expect(step(trace, 'additional-401k').cashAfter).toBe(0);
    expect(trace.placed).toBeCloseTo(1026.9231, 4);
    expect(trace.leftover).toBe(result.remainingAmount);
  });

  it('records the match figures', () => {
    const f = figures(trace, 'employer-match');
    expect(f.annualSalary).toBeCloseTo(104000, 9); // 4,000 x 26
    expect(f.limitAnnual).toBeCloseTo(6240, 9); // 6% x 104,000
    expect(f.currentAnnual).toBeCloseTo(4160, 9); // 4% x 104,000
    expect(f.shortPerPaycheck).toBeCloseTo(80, 9); // (6,240 - 4,160) / 26
    expect(f.rateAfter).toBe(0.06); // the whole gap is filled
    expect(f.matchAdded).toBeCloseTo(40, 9); // 80 x 50%
    expect(f.preTaxShare).toBe(1);
    expect(f.incomeTaxRate).toBeCloseTo(0.313, 9); // 22% + CA 9.3%
    expect(f.taxSaving).toBeCloseTo(25.04, 9); // 80 x 31.3%
    expect(f.taxSaving).toBe(-result.allocations[0].taxImpact);
  });

  it('records the emergency fund, HSA, Roth IRA and 401(k) figures', () => {
    expect(figures(trace, 'emergency-full')).toEqual({
      kind: 'emergency-full',
      monthlyExpenses: 3000,
      targetMonths: 3,
      target: 9000,
      held: 9000,
      needed: 0,
      apy: 0.04,
    });

    const hsa = figures(trace, 'hsa-max');
    expect(hsa.limit).toBe(4400);
    expect(hsa.catchUp).toBe(0);
    expect(hsa.room).toBe(4400); // 4,400 - 0 employer - 0 x 12
    expect(hsa.roomPerPaycheck).toBeCloseTo(169.2308, 4); // 4,400 / 26
    expect(hsa.beforePerPaycheck).toBe(0);
    expect(hsa.afterPerPaycheck).toBeCloseTo(169.2308, 4); // 0 + 169.23
    expect(hsa.taxRate).toBeCloseTo(0.3895, 9); // 31.3% + 7.65% FICA
    expect(hsa.taxSaving).toBeCloseTo(65.9154, 4); // 169.23 x 38.95%

    const roth = figures(trace, 'roth-ira');
    expect(roth.limit).toBe(7500);
    expect(roth.phaseoutFraction).toBeNull(); // 104,000 < 153,000
    expect(roth.currentMonthly).toBe(200);
    expect(roth.room).toBe(5100); // 7,500 - 200 x 12
    expect(roth.roomPerPaycheck).toBeCloseTo(196.1538, 4); // 5,100 / 26
    expect(roth.beforePerPaycheck).toBeCloseTo(92.3077, 4); // 200 x 12 / 26
    expect(roth.afterPerPaycheck).toBeCloseTo(288.4615, 4); // 92.31 + 196.15
    expect(roth.recommendation).toBe('mixed');

    const k = figures(trace, 'additional-401k');
    expect(k.limit).toBe(24500);
    expect(k.plannedAnnual).toBeCloseTo(2080, 9); // the match step's 80 x 26
    expect(k.room).toBeCloseTo(18260, 9); // 24,500 - 4,160 - 2,080
    expect(k.roomPerPaycheck).toBeCloseTo(702.3077, 4); // 18,260 / 26
    expect(k.preTaxShare).toBe(0.5);
    expect(k.taxSaving).toBeCloseTo(91.0108, 4); // 581.54 x 0.5 x 31.3%
    expect(k.rateBefore).toBeCloseTo(0.06, 12); // 4% + 2,080 / 104,000
    expect(k.rateAfter).toBeCloseTo(0.2053846, 6); // 6% + 581.54 / 4,000
  });

  it('links the missed-match note to the match step', () => {
    expect(result.skippedItems.map((n) => n.id)).toEqual(['missed-employer-match']);
    expect(step(trace, 'employer-match').noteIds).toEqual(['missed-employer-match']);
    expect(trace.otherNoteIds).toEqual([]);
  });

  it('records the projection inputs and outputs', () => {
    const p = trace.projection;
    expect(p.years).toBe(10);
    expect(p.marketReturn).toBe(0.07);
    expect(p.cashReturn).toBe(0.04);
    expect(p.startingNetWorth).toBe(34000); // 9,000 cash + 25,000 invested
    expect(p.leftoverAnnual).toBe(26700); // (5,525 - 3,000 - 300) x 12
    expect(p.baselineSavingRate).toBe(0.1);
    expect(p.current).toMatchObject({ deferral: 4160, match: 2080, fromTakeHome: 2670, market: 8910, cash: 0, debt: 0 });
    expect(p.plan.extraDeferral).toBeCloseTo(2080, 9);
    expect(p.plan.match).toBe(3120); // (4,160 + 2,080) x 50%
    expect(p.plan.taxSavings).toBeCloseTo(4731.12, 6); // (25.04 + 65.92 + 91.01) x 26
    expect(p.plan.fromTakeHome).toBeCloseTo(26700, 6); // 1,026.92 x 26
    expect(p.plan.market).toBeCloseTo(38711.12, 6); // 4,160 + 3,120 + 4,731.12 + 26,700
    expect(p.current.total).toBe(8910);
    expect(p.plan.total).toBeCloseTo(38711.12, 6); // no cash or debt in this plan
    expect(p.current.tenYear).toBe(result.projections.currentPath.tenYear);
    expect(p.plan.tenYear).toBe(result.projections.optimizedPath.tenYear);
    expect(p.difference).toBe(result.projections.improvement.tenYear);
    expect(Math.round(p.current.tenYear)).toBe(193889);
    expect(Math.round(p.plan.tenYear)).toBe(618683);
  });
});

describe('trace: high-interest debt', () => {
  const { trace, allocations, skippedItems } = calculateOptimalAllocation(PAYCHECK_CASES.highInterestDebt);

  it('pays the card with all the cash left after the match', () => {
    const s = step(trace, 'high-interest-debt');
    expect(s.state).toBe('urgent');
    expect(s.binding).toBe('cash');
    expect(allocations[s.allocationIndex!].id).toBe('high-interest-debt');
    expect(s.cashBefore).toBeCloseTo(946.9231, 4); // 1,026.92 - 80
    expect(s.cashAfter).toBe(0);
    const f = figures(trace, 'high-interest-debt');
    expect(f.name).toBe('Card'); // 24% beats the 5% car loan
    expect(f.rate).toBe(0.24);
    expect(f.minimumPerPaycheck).toBeCloseTo(69.2308, 4); // 150 x 12 / 26
    expect(f.room).toBeCloseTo(4930.7692, 4); // 5,000 - 69.23
    expect(f.maxAnnualInterest).toBe(1200); // 5,000 x 24%
    expect(f.annualInterestSaved).toBe(1200); // 946.92 x 26 x 24% x 0.5 = 2,954 capped at 1,200
  });

  it('leaves the later steps unrun and the car-loan note unlinked', () => {
    expect(trace.steps.slice(2).every((s) => !s.ran && s.figures === null)).toBe(true);
    expect(skippedItems.map((n) => n.id)).toEqual(['low-interest-debt-prepayment', 'missed-employer-match']);
    expect(trace.otherNoteIds).toEqual(['low-interest-debt-prepayment']);
    expect(trace.projection.debtReturn).toBe(0.24);
    expect(trace.projection.plan.debt).toBeCloseTo(24620, 6); // 946.92 x 26
  });
});

describe('trace: emergency fund short', () => {
  const { trace } = calculateOptimalAllocation(PAYCHECK_CASES.emergencyShort);

  it('records the target, the balance and the cash that bound the amount', () => {
    const s = step(trace, 'emergency-full');
    expect(s.state).toBe('open');
    expect(s.binding).toBe('cash');
    expect(s.noteIds).toEqual(['low-emergency-fund-apy']);
    expect(figures(trace, 'emergency-full')).toMatchObject({
      target: 18000, // 6 x 3,000
      held: 2000,
      needed: 16000,
      apy: 0.01,
    });
    expect(s.cashBefore - s.cashAfter).toBeCloseTo(946.9231, 4);
    expect(trace.projection.cashReturn).toBe(0.01);
    expect(trace.projection.plan.cash).toBeCloseTo(24620, 6);
    expect(trace.projection.plan.total).toBeCloseTo(10011.04 + 24620, 6); // market + cash
  });
});

describe('trace: necessary expenses above take-home', () => {
  const result = calculateOptimalAllocation(PAYCHECK_CASES.incomeShortfall);
  const { trace } = result;

  it('records the negative balance before the clamp and runs no step', () => {
    expect(trace.necessary.perPaycheck).toBeCloseTo(2769.2308, 4); // 6,000 x 12 / 26
    expect(trace.toPlaceBeforeClamp).toBeCloseTo(-357.6923, 4); // 2,550 - 2,769.23 - 138.46
    expect(trace.toPlace).toBe(0);
    expect(result.incomeShortfall).toBeCloseTo(219.2308, 4); // 2,769.23 - 2,550, fun money not included
    expect(trace.steps.every((s) => !s.ran && s.allocationIndex === null && s.figures === null)).toBe(true);
    expect(step(trace, 'employer-match').state).toBe('urgent');
    expect(step(trace, 'employer-match').noteIds).toEqual(['missed-employer-match']);
    expect(trace.placed).toBe(0);
    expect(trace.leftover).toBe(0);
    expect(trace.projection.leftoverAnnual).toBe(0);
    expect(trace.projection.difference).toBe(0);
  });
});

describe('trace: no 401(k)', () => {
  const { trace } = calculateOptimalAllocation(PAYCHECK_CASES.no401k);

  it('skips both 401(k) steps and records the family HSA with catch-up', () => {
    expect(trace.pay).toMatchObject({ traditional: 0, roth: 0, match: 0, residualTaxes: 1450, taxable: 4000 });
    expect(step(trace, 'employer-match')).toMatchObject({ state: 'not-applicable', skipReason: 'not-available', figures: null });
    expect(step(trace, 'additional-401k')).toMatchObject({ ran: true, skipReason: 'not-available', figures: null });
    const hsa = figures(trace, 'hsa-max');
    expect(hsa).toMatchObject({ coverage: 'family', baseLimit: 8750, catchUp: 1000, limit: 9750, employerAnnual: 1000 });
    expect(hsa.room).toBe(7550); // 9,750 - 1,000 - 100 x 12
    expect(hsa.roomPerPaycheck).toBeCloseTo(290.3846, 4); // 7,550 / 26
    expect(hsa.beforePerPaycheck).toBeCloseTo(46.1538, 4); // 100 x 12 / 26
    const roth = figures(trace, 'roth-ira');
    expect(roth.baseLimit).toBe(8600); // 7,500 + 1,100 at 56
    expect(roth.currentMonthly).toBe(100); // the traditional IRA counts against the shared limit
    expect(roth.room).toBe(7400);
    const taxable = step(trace, 'taxable-investment');
    expect(taxable).toMatchObject({ ran: true, binding: 'cash', figures: { kind: 'taxable-investment' } });
    expect(taxable.cashBefore).toBeCloseTo(451.9231, 4);
    expect(trace.projection.current.deferral).toBe(0);
  });
});

describe('trace: other paths', () => {
  it('records the phase-out and the after-tax 401(k)', () => {
    const phase = calculateOptimalAllocation(PAYCHECK_CASES.weeklySplitPhaseout).trace;
    expect(phase.periodsPerYear).toBe(52);
    const roth = figures(phase, 'roth-ira');
    expect(roth.phaseoutFraction).toBeCloseTo(0.2, 12); // (156,000 - 153,000) / 15,000
    expect(roth.limit).toBe(6880); // floor(8,600 x 0.8)
    expect(phase.pay.roth).toBe(90); // 3,000 x 3%

    const mega = calculateOptimalAllocation(PAYCHECK_CASES.highEarnerMega).trace;
    expect(figures(mega, 'roth-ira').limit).toBe(0); // 312,000 above the joint phase-out
    expect(step(mega, 'roth-ira').skipReason).toBe('income');
    expect(step(mega, 'employer-match').skipReason).toBe('no-room'); // 10% >= 6%
    const m = figures(mega, 'mega-backdoor');
    expect(m.limit).toBe(83250); // 415(c) at 61
    expect(m.employerMatchAnnual).toBeCloseTo(9360, 9); // 312,000 x 50% x 6%
    expect(step(mega, 'mega-backdoor').binding).toBe('room'); // taxable takes the rest
    expect(figures(mega, 'additional-401k').rateAfter).toBeCloseTo(0.1 + 175 / 12000, 12);
  });

  it('records a Roth-preferred plan and a partial match', () => {
    const t = calculateOptimalAllocation(PAYCHECK_CASES.rothMatchRoth401k).trace;
    const f = figures(t, 'employer-match');
    expect(f.preTaxShare).toBe(0);
    expect(f.taxSaving).toBe(0);
    expect(t.steps.find((s) => s.id === 'emergency-full')?.binding).toBe('cash');
  });

  it('notes the step that stopped below its minimum or chose Traditional', () => {
    const tiny = traceRothIRA(EXAMPLE, 40);
    expect(tiny.skipReason).toBe('below-minimum');
    expect(tiny.figures?.recommendation).toBeNull();
    expect(tiny.figures?.afterPerPaycheck).toBe(tiny.figures?.beforePerPaycheck);
    const peak = traceRothIRA(
      exampleWith({ taxes: { federalBracket: 0.32 }, preferences: { isPeakEarnings: true } }),
      500
    );
    expect(peak.skipReason).toBe('traditional-preferred');
    expect(peak.figures?.recommendation).toBe('traditional');
    const full = traceRothIRA(exampleWith({ iraContributions: { traditional: 0, roth: 625 } }), 500);
    expect(full.skipReason).toBe('no-room');
    expect(traceAdditional401k(EXAMPLE, 40).skipReason).toBe('below-minimum');
    expect(traceAdditional401k(exampleWith({ employer401k: { currentContribution: 0.3 } }), 500).skipReason).toBe('no-room');
    const trad = traceAdditional401k(
      exampleWith({ taxes: { federalBracket: 0.32 }, preferences: { isPeakEarnings: true } }),
      500
    );
    expect(trad.figures).toMatchObject({ recommendation: 'traditional', preTaxShare: 1 });
    expect(trad.figures?.taxSaving).toBeCloseTo(500 * 0.413, 9);
  });

  it('reports the stop reasons of the step functions called directly', () => {
    expect(traceEmployerMatch(exampleWith({ employer401k: { matchPercent: 0 } }), 100).skipReason).toBe('not-available');
    expect(traceEmployerMatch(EXAMPLE, 0).skipReason).toBe('no-cash');
    const capped = traceEmployerMatch(EXAMPLE, 30);
    expect(capped.binding).toBe('cash');
    expect(capped.figures?.rateAfter).toBeCloseTo(0.04 + 30 / 4000, 12);
    expect(traceHighInterestDebt(exampleWith({ debts: [CARD_24] }), 0).skipReason).toBe('no-cash');
    expect(
      traceHighInterestDebt(exampleWith({ debts: [{ ...CARD_24, balance: 50 }] }), 100).skipReason
    ).toBe('no-room'); // 50 is below one minimum per paycheck
    expect(traceEmergencyFundCompletion(exampleWith({ preferences: { necessaryExpenses: 0 } }), 100).skipReason).toBe('no-target');
    expect(traceEmergencyFundCompletion(exampleWith({ preferences: { currentEmergencyFund: 0 } }), 0).skipReason).toBe('no-cash');
    expect(traceHSAOptimal(EXAMPLE, 0).skipReason).toBe('no-cash');
    expect(traceHSAOptimal(exampleWith({ hsa: { currentContribution: 400 } }), 100).skipReason).toBe('no-room');
    expect(traceHSAOptimal(exampleWith({ hsa: { eligible: false } }), 100).skipReason).toBe('not-available');
    expect(traceTaxableInvestment(EXAMPLE, 0).skipReason).toBe('no-cash');
    const megaBase = { ...PAYCHECK_CASES.highEarnerMega, income: updateLegacyIncomeFields(PAYCHECK_CASES.highEarnerMega.income) };
    expect(traceMegaBackdoorRoth(EXAMPLE, 500).skipReason).toBe('not-available');
    expect(
      traceMegaBackdoorRoth(exampleWith({ employer401k: { afterTaxAvailable: true } }), 500).skipReason
    ).toBe('income');
    expect(traceMegaBackdoorRoth(megaBase, 50).skipReason).toBe('below-minimum');
    expect(
      traceMegaBackdoorRoth({ ...megaBase, benefits: { ...megaBase.benefits, employer401k: { ...megaBase.benefits.employer401k, currentContribution: 0.3 } } }, 500).skipReason
    ).toBe('no-room');
  });
});

describe('one step-status rule', () => {
  it('the trace and the old step cards agree on every case', () => {
    for (const inputs of Object.values(PAYCHECK_CASES)) {
      const result = calculateOptimalAllocation(inputs);
      // The engine reads the profile with its monthly fields refreshed from the paycheck.
      const engineProfile = { ...inputs, income: updateLegacyIncomeFields(inputs.income) };
      const cards = calculateStepStatus(FINANCIAL_STEPS, result.allocations, engineProfile);
      for (const card of cards) {
        const traced = result.trace.steps.find((s) => s.id === card.id)!;
        const { state } = stepCondition(card.id, engineProfile);
        expect(traced.state).toBe(state);
        expect(card.isNotApplicable).toBe(state === 'not-applicable');
        expect(card.isComplete).toBe(state === 'complete');
        expect(card.isUrgent).toBe(state === 'urgent');
      }
    }
  });

  it('reads an unknown step as open', () => {
    expect(stepCondition('something-else', EXAMPLE)).toEqual({
      isNotApplicable: false,
      isComplete: false,
      isUrgent: false,
      state: 'open',
    });
  });
});
