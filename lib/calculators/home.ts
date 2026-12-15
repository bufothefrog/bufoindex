/**
 * The home page's words: one tile per calculator (a big answer line and a
 * small line under it) and one value per box of the money-flow diagram, read
 * from each engine's trace through that calculator's own formatter. Pure.
 */

import type { LeverageTrace } from '@/lib/calculations/leverageTrace';
import type { RebalanceResultV2 } from '@/lib/calculations/portfolioRebalancing';
import type { RetirementTrace } from '@/lib/calculations/retirementTrace';
import type { FieldErrors, Get } from '@/lib/fields/types';
import type { PaycheckTrace } from '@/lib/calculations/paycheckTrace';
import type { CalculatorId } from './types';
import { titleText as leverageQuestion } from './leverage/pageText';
import { horizonText, multipleText, pageTitle, resultHeadline as leverageHeadline } from './leverage/traceLines';
import { dollars as paycheckDollars, takeHomeLabel } from './paycheck/traceLines';
import { money, planAccounts } from './portfolio/traceLines';
import { savedText } from './retirement/pageText';
import { dollars as retirementDollars, resultHeadline as retirementHeadline } from './retirement/traceLines';

/** The tiles in the order money moves (the diagram's order), each with its question. */
export function tileQuestions(get: Get | null): ReadonlyArray<{ id: CalculatorId; question: string }> {
  return [
    { id: 'paycheck', question: 'Where should each paycheck go?' },
    { id: 'portfolio', question: 'What should my deposit buy?' },
    // The ratio as the profile holds it; the default's 2x before the profile hydrates.
    { id: 'leverage', question: get ? leverageQuestion(get) : pageTitle(2) },
    { id: 'retirement', question: 'Am I on track to retire?' },
  ];
}

/** What a tile shows under its question. An empty answer keeps its line's height. */
export interface TileText {
  answer: string;
  detail: string;
}

export const TILE_BLANK: TileText = { answer: '', detail: '' };
export const TILE_UPDATING: TileText = { answer: '', detail: 'updating' };
export const TILE_NEEDS_ANSWERS: TileText = { answer: '--', detail: 'needs your answers' };
export const TILE_FAILED: TileText = { answer: '--', detail: 'could not run' };

/** "save $1,027" / "of each $2,550": what the plan places out of one paycheck. */
export function paycheckTile(trace: PaycheckTrace): TileText {
  return { answer: `save ${paycheckDollars(trace.placed)}`, detail: `of each ${paycheckDollars(trace.pay.net)}` };
}

/** Characters two trades may take on the big line before the second one moves into "+N more" (it fits a 360px phone). */
export const TRADES_LINE_BUDGET = 18;

/** "VXUS x5, BND x1" / "with the next $500"; past two trades, "+1 more with the next $500". */
export function portfolioTile(result: RebalanceResultV2): TileText {
  const trades = planAccounts(result).flatMap((account) =>
    account.trades.map((trade) => `${trade.action === 'sell' ? 'sell ' : ''}${trade.ticker} x${trade.shares}`)
  );
  const deposit = result.totalDeposit > 0 ? `with the next ${money(result.totalDeposit)}` : '';
  if (trades.length === 0) return { answer: 'nothing to buy', detail: deposit };
  const two = trades.slice(0, 2).join(', ');
  const shown = two.length <= TRADES_LINE_BUDGET ? Math.min(2, trades.length) : 1;
  const more = trades.length - shown;
  const answer = trades.slice(0, shown).join(', ');
  if (more === 0) return { answer, detail: deposit };
  return { answer, detail: [`+${more} more`, deposit].filter(Boolean).join(' ') };
}

/** "202 of 500" / "markets end behind". */
export function leverageTile(trace: LeverageTrace): TileText {
  return { answer: leverageHeadline(trace).count, detail: 'markets end behind' };
}

/** "1,000 of 1,000" / "runs last to 90". */
export function retirementTile(trace: RetirementTrace): TileText {
  return { answer: retirementHeadline(trace).count, detail: `runs last to ${trace.lifeExpectancy}` };
}

/** One calculator's run as the home page sees it. */
export interface TileRun<R> {
  /** Validation errors for the visitor's profile, or 'calculation' for a run that failed. */
  errors: FieldErrors;
  /** True while a run for the visitor's profile is on its way. */
  pending: boolean;
  /** The latest results; they belong to the visitor's profile unless pending or errors say otherwise. */
  results: R | null;
}

/**
 * The tile for one run: '--' when the profile cannot run, 'updating' while a
 * newer run is on its way (never an older profile's answer), else the answer.
 */
export function tileText<R>(run: TileRun<R> | null, text: (results: R) => TileText): TileText {
  if (!run) return TILE_BLANK;
  const keys = Object.keys(run.errors);
  if (keys.length > 0) return keys.length === 1 && keys[0] === 'calculation' ? TILE_FAILED : TILE_NEEDS_ANSWERS;
  if (run.pending || !run.results) return TILE_UPDATING;
  return text(run.results);
}

export type FlowBoxId = 'paycheck' | 'invest' | 'rebalance' | 'leverage' | 'retirement';

/** The diagram's boxes, in the order money moves. */
export const FLOW_BOXES: ReadonlyArray<{ id: FlowBoxId; label: string }> = [
  { id: 'paycheck', label: 'Paycheck' },
  { id: 'invest', label: 'Invest' },
  { id: 'rebalance', label: 'Rebalance' },
  { id: 'leverage', label: 'Leverage' },
  { id: 'retirement', label: 'Retirement' },
];

/** The calculator behind each box of the diagram; Invest is not one. */
export const FLOW_BOX_CALCULATOR: Readonly<Record<FlowBoxId, CalculatorId | null>> = {
  paycheck: 'paycheck',
  invest: null,
  rebalance: 'portfolio',
  leverage: 'leverage',
  retirement: 'retirement',
};

export interface FlowSources {
  paycheck: PaycheckTrace | null;
  leverage: LeverageTrace | null;
  retirement: RetirementTrace | null;
  /** The visitor's profile with its derived leaves filled, as the calculator pages read it; null before hydration. */
  get: Get | null;
}

/** Each box's value, null where there is nothing to show yet. */
export function flowValues({ paycheck, leverage, retirement, get }: FlowSources): Record<FlowBoxId, string | null> {
  return {
    paycheck: paycheck ? `${takeHomeLabel(paycheck)} take-home` : null,
    invest: retirement ? `${retirementDollars(retirement.monthlySavings)} a month` : null,
    rebalance: get ? savedText(get) : null,
    leverage: leverage ? `${multipleText(leverage)}, ${horizonText(leverage)}` : null,
    retirement: retirement ? `retire at ${retirement.retirementAge}` : null,
  };
}
