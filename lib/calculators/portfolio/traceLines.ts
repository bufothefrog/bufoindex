/**
 * The rebalancer page's figures and math lines, read from the engine's own
 * trace (RebalanceTrace in lib/calculations/portfolioRebalancing.ts). Pure:
 * nothing here recomputes a figure the engine produced; it only rounds the
 * trace's raw floats for display through lib/format.ts and lays them out as
 * the lines MathPanel and InfoPeek print. The input echoes (a holding's
 * shares x price, the targets' total) are the only sums made here, and they
 * are labelled as such where they are built.
 */

import {
  BUILTIN_ASSET_CLASSES,
  getAssetClassLabel,
  type AccountType,
  type AssetClass,
  type CustomAssetClass,
  type RebalanceResultV2,
  type RebalanceTrace,
  type RebalanceTraceBuy,
  type RebalanceTraceGroup,
  type RebalanceTraceSell,
  type RebalanceTraceStep,
} from '@/lib/calculations/portfolioRebalancing';
import { ACCOUNT_TYPE_LABELS } from '@/lib/constants/labels';
import { formatCount, formatCurrency, formatPercent, formatShares } from '@/lib/format';

/**
 * One line of shown math, the shape components/flow/MathLines prints: a
 * plain line, an expression and its result, or a heading that opens a group.
 */
export type TraceLine =
  | string
  | { expression: string; result: string; tone?: 'default' | 'warning'; equals?: boolean; after?: string }
  | { heading: string };

// ---------------------------------------------------------------------------
// Labels and number formats
// ---------------------------------------------------------------------------

/** Stands in for a blank ticker. */
export const NO_TICKER = '?';

const LONG_LABELS: Readonly<Record<string, string>> = {
  'us-stock': 'US stocks',
  'intl-stock': 'Intl stocks',
  bonds: 'Bonds',
  reits: 'REITs',
  cash: 'Cash',
  other: 'Other',
};

const SHORT_LABELS: Readonly<Record<string, string>> = {
  'us-stock': 'US',
  'intl-stock': 'Intl',
  bonds: 'Bonds',
  reits: 'REITs',
  cash: 'Cash',
  other: 'Other',
};

/** A class's name on the target sliders ("US stocks"); a custom class keeps its own label. */
export function classLabel(cls: AssetClass, customs: readonly CustomAssetClass[] = []): string {
  return LONG_LABELS[cls] ?? getAssetClassLabel(cls, [...customs]);
}

/** A class's short name in the rows and the math ("US"); a custom class keeps its own label. */
export function classShortLabel(cls: AssetClass, customs: readonly CustomAssetClass[] = []): string {
  return SHORT_LABELS[cls] ?? getAssetClassLabel(cls, [...customs]);
}

/** Built-ins in their canonical order, then customs in registration order, then any other id. */
export function classOrder(classes: readonly AssetClass[], customs: readonly CustomAssetClass[] = []): AssetClass[] {
  const rank = (cls: AssetClass): number => {
    const builtin = (BUILTIN_ASSET_CLASSES as readonly string[]).indexOf(cls);
    if (builtin >= 0) return builtin;
    const custom = customs.findIndex((c) => c.id === cls);
    return custom >= 0 ? BUILTIN_ASSET_CLASSES.length + custom : Number.MAX_SAFE_INTEGER;
  };
  return classes
    .map((cls, index) => ({ cls, index }))
    .sort((a, b) => rank(a.cls) - rank(b.cls) || a.index - b.index)
    .map(({ cls }) => cls);
}

/** The account's tax type as the small tag prints it ("tax-free"). */
export function taxTag(type: AccountType): string {
  return ACCOUNT_TYPE_LABELS[type].toLowerCase();
}

function hasCents(amount: number): boolean {
  return Math.abs(amount - Math.round(amount)) >= 0.005;
}

/** Whole dollars, or cents when the amount has them ($3,750; $3,759.62). */
export function money(amount: number): string {
  return formatCurrency(amount, { cents: hasCents(amount) });
}

/** A bare number inside a formula, at most two decimals (3,860; 70.5). */
export function plain(value: number): string {
  return formatCount(value, { maxDigits: 2 });
}

/** A share count at the trace's precision (10; 10.2933). */
export function shareCount(shares: number, shareDecimals: number): string {
  return formatShares(shares, { whole: shareDecimals === 0 });
}

/** A target or a share of the portfolio: "55%", "33.3%". */
function targetPercent(fraction: number): string {
  return formatPercent(fraction);
}

/** An allocation after the trades, always one decimal: "56.1%", "20.0%". */
export function allocationPercent(fraction: number): string {
  return formatPercent(fraction, { digits: 1 });
}

/** The lines with `label: ` before the first, so a panel of several rows reads row by row. */
export function labelled(label: string, lines: readonly TraceLine[]): TraceLine[] {
  return lines.map((line, index) => {
    if (index > 0 || (typeof line !== 'string' && ('heading' in line || 'note' in line))) return line;
    return typeof line === 'string' ? `${label}: ${line}` : { ...line, expression: `${label}: ${line.expression}` };
  });
}

// ---------------------------------------------------------------------------
// Input echoes (steps 1 to 3)
// ---------------------------------------------------------------------------

/** A holding row: "12 x $375 = $4,500" (an echo of the inputs, shares times price). */
export function holdingLine(shares: number, price: number): string {
  return `${formatShares(shares)} x ${money(price)} = ${money(shares * price)}`;
}

/** The targets' total as the step 1 header and math show it ("100%"; an echo of the inputs). */
export function targetsTotal(fractions: readonly number[]): number {
  return fractions.reduce((sum, f) => sum + f, 0);
}

/** "55% + 20% + 20% + 5% = 100%", the result in the warning tone when it is not 100%. */
export function targetsSumLine(fractions: readonly number[], valid: boolean): TraceLine {
  return {
    expression: fractions.length > 0 ? fractions.map(targetPercent).join(' + ') : '0%',
    result: targetPercent(targetsTotal(fractions)),
    tone: valid ? 'default' : 'warning',
  };
}

/** The value held, from the trace: "$13,300". */
export function heldLabel(group: RebalanceTraceGroup): string {
  return money(group.valueHeld);
}

/** "$4,500 + $850 + ... = $13,300": the engine's holding values and the trace's total. */
export function heldSumLine(values: readonly number[], group: RebalanceTraceGroup): TraceLine {
  return { expression: values.length > 0 ? values.map(money).join(' + ') : '$0', result: money(group.valueHeld) };
}

/** "$500 + $1,000 = $1,500": each account's deposit and the group's new cash, from the trace. */
export function cashSumLine(trace: RebalanceTrace, group: RebalanceTraceGroup): TraceLine {
  const deposits = trace.accountsEnd.map((a) => a.deposit).filter((d) => d > 0);
  return { expression: deposits.length > 0 ? deposits.map(money).join(' + ') : '$0', result: money(group.newCash) };
}

/** The wire under step 3: "$13,300 + $1,500 = $14,800". */
export function combinedLabel(group: RebalanceTraceGroup): string {
  return `${money(group.valueHeld)} + ${money(group.newCash)} = ${money(group.combinedTotal)}`;
}

// ---------------------------------------------------------------------------
// Step 4: shortfall by class
// ---------------------------------------------------------------------------

export type GapStatus = 'over' | 'short' | 'even' | 'none';

export interface GapRow {
  assetClass: AssetClass;
  label: string;
  status: GapStatus;
  /** "over $3,860", "short $2,110", "on target" or "no target". */
  text: string;
  lines: TraceLine[];
}

/**
 * One row per class the sell phase evaluated, in canonical class order. A
 * class with no target is never traded: it reads "no target" while it is
 * held and is left out when nothing of it is held.
 */
export function gapRows(group: RebalanceTraceGroup, customs: readonly CustomAssetClass[] = []): GapRow[] {
  const byClass = new Map(group.classes.map((c) => [c.assetClass, c]));
  const rows: GapRow[] = [];
  for (const cls of classOrder(Array.from(byClass.keys()), customs)) {
    const c = byClass.get(cls)!;
    const label = classShortLabel(cls, customs);
    if (c.targetFraction <= 0) {
      if (c.held <= 0) continue;
      rows.push({
        assetClass: cls,
        label,
        status: 'none',
        text: 'no target',
        lines: [{ expression: `${label} held`, result: money(c.held), equals: false, after: 'with no target, not traded' }],
      });
      continue;
    }
    const gap = money(Math.abs(c.gap));
    const status: GapStatus = gap === money(0) ? 'even' : c.gap < 0 ? 'over' : 'short';
    const text = status === 'even' ? 'on target' : `${status} ${gap}`;
    rows.push({
      assetClass: cls,
      label,
      status,
      text,
      lines: [
        { expression: `${targetPercent(c.targetFraction)} x ${money(group.combinedTotal)}`, result: money(c.targetDollars) },
        {
          expression: `${money(c.targetDollars)} - ${money(c.held)} held`,
          result: text,
          tone: status === 'over' ? 'warning' : 'default',
        },
      ],
    });
  }
  return rows;
}

// ---------------------------------------------------------------------------
// Step 5: the trades
// ---------------------------------------------------------------------------

function roundedDown(expression: string, shareDecimals: number): string {
  return shareDecimals === 0 ? `floor( ${expression} )` : `${expression} rounded down to ${shareDecimals} places`;
}

/** The lines behind one sale, as the engine made it. */
export function sellLines(
  step: RebalanceTraceSell,
  accountName: string,
  shareDecimals: number,
  customs: readonly CustomAssetClass[] = []
): TraceLine[] {
  const ratio = `${plain(step.overweight)} / ${plain(step.price)}`;
  const raw = step.cappedByHolding ? `min(${ratio}, ${shareCount(step.sharesHeld, shareDecimals)} held)` : ratio;
  return [
    { expression: `${classShortLabel(step.assetClass, customs)} over`, result: money(step.overweight), equals: false },
    { expression: roundedDown(raw, shareDecimals), result: shareCount(step.shares, shareDecimals) },
    {
      expression: `${shareCount(step.shares, shareDecimals)} x ${money(step.price)}`,
      result: money(step.proceeds),
      after: 'freed',
    },
    step.taxable ? `${accountName}: taxable sale` : `${accountName}: no tax on a sale`,
  ];
}

/** The lines behind one purchase, as the engine made it. */
export function buyLines(
  step: RebalanceTraceBuy,
  accountName: string,
  shareDecimals: number,
  customs: readonly CustomAssetClass[] = []
): TraceLine[] {
  const raw = `min(${plain(step.cashBefore)}, ${plain(step.shortfall)}) / ${plain(step.price)}`;
  const lines: TraceLine[] = [
    { expression: `${classShortLabel(step.assetClass, customs)} short`, result: money(step.shortfall), equals: false },
    { expression: roundedDown(raw, shareDecimals), result: shareCount(step.shares, shareDecimals) },
    { expression: `${shareCount(step.shares, shareDecimals)} x ${money(step.price)}`, result: money(step.cost) },
  ];
  if (step.openedPosition) lines.push(`new ${step.ticker || NO_TICKER} position in ${accountName}`);
  lines.push({ expression: 'cash left', result: money(step.cashAfter), equals: false });
  return lines;
}

export interface PlanTrade {
  /** Unique within the plan. */
  key: string;
  action: 'sell' | 'buy';
  ticker: string;
  /** "10", "10.2933". */
  shares: string;
  /** "+$3,750" for a sale, "$2,940" for a purchase. */
  amount: string;
  /** "Sell VTI x10", for names and the copied text. */
  label: string;
  openedPosition: boolean;
  lines: TraceLine[];
}

export interface PlanAccount {
  accountId: string;
  name: string;
  /** "tax-free", "taxable", "tax-deferred". */
  tag: string;
  trades: PlanTrade[];
  /** The account's cash at the end, "$25". */
  cashLeft: string;
}

function steps(trace: RebalanceTrace): RebalanceTraceStep[] {
  return trace.groups.flatMap((g) => g.steps);
}

/**
 * The trades per account, each account's in the trace's step order. An
 * account shows when it trades or had new cash; its cash left comes from
 * trace.accountsEnd.
 */
export function planAccounts(result: RebalanceResultV2, customs: readonly CustomAssetClass[] = []): PlanAccount[] {
  const { trace } = result;
  const all = steps(trace);
  return result.accounts.flatMap((account): PlanAccount[] => {
    const own = all.filter((s) => s.accountId === account.accountId);
    if (own.length === 0 && account.deposit <= 0) return [];
    const end = trace.accountsEnd.find((a) => a.accountId === account.accountId);
    const trades = own.map((step, index): PlanTrade => {
      const ticker = step.ticker || NO_TICKER;
      const shares = shareCount(step.shares, trace.shareDecimals);
      if (step.phase === 'sell') {
        return {
          key: `${account.accountId}-${index}`,
          action: 'sell',
          ticker,
          shares,
          amount: formatCurrency(step.proceeds, { signed: true, cents: hasCents(step.proceeds) }),
          label: `Sell ${ticker} x${shares}`,
          openedPosition: false,
          lines: sellLines(step, account.accountName, trace.shareDecimals, customs),
        };
      }
      return {
        key: `${account.accountId}-${index}`,
        action: 'buy',
        ticker,
        shares,
        amount: money(step.cost),
        label: `Buy ${ticker} x${shares}`,
        openedPosition: step.openedPosition,
        lines: buyLines(step, account.accountName, trace.shareDecimals, customs),
      };
    });
    return [
      {
        accountId: account.accountId,
        name: account.accountName,
        tag: taxTag(account.accountType),
        trades,
        cashLeft: money(end?.cashLeft ?? account.depositLeftover),
      },
    ];
  });
}

/** True when the plan has at least one trade. */
export function hasTrades(result: RebalanceResultV2): boolean {
  return steps(result.trace).length > 0;
}

/** The taxable sales line, or null when the plan sells nothing in a taxable account. */
export function taxableSalesText(result: RebalanceResultV2): string | null {
  return result.taxEventDollars > 0 ? `${money(result.taxEventDollars)} of sales in taxable` : null;
}

/**
 * The Show math panel of step 5: one group per trade in the order the engine
 * made them (the trace's steps), each headed "1  Brokerage  buy VXUS", then a
 * heading per account with new cash but no trade, then the taxable sales.
 */
export function planMathLines(result: RebalanceResultV2, accounts: readonly PlanAccount[]): TraceLine[] {
  const byId = new Map(accounts.map((a) => [a.accountId, a]));
  const seen = new Map<string, number>();
  const lines: TraceLine[] = [];
  steps(result.trace).forEach((step, index) => {
    const account = byId.get(step.accountId);
    const nth = seen.get(step.accountId) ?? 0;
    seen.set(step.accountId, nth + 1);
    const trade = account?.trades[nth];
    if (!account || !trade) return;
    lines.push({ heading: `${index + 1}  ${account.name}  ${trade.action} ${trade.ticker}` }, ...trade.lines);
  });
  for (const account of accounts) {
    if (account.trades.length === 0) lines.push({ heading: `${account.name}  no trades, ${account.cashLeft} left` });
  }
  const taxable = taxableSalesText(result);
  if (taxable) lines.push({ heading: taxable });
  return lines;
}

/** The plan as plain text, for the Copy button. */
export function planText(accounts: readonly PlanAccount[], result: RebalanceResultV2): string {
  if (!hasTrades(result)) return 'Nothing to trade.';
  const lines: string[] = [];
  for (const account of accounts) {
    lines.push(`${account.name} (${account.tag})`);
    for (const trade of account.trades) lines.push(`${trade.action.toUpperCase()} ${trade.ticker} x${trade.shares}  ${trade.amount}`);
    lines.push(`${account.cashLeft} left`);
  }
  const taxable = taxableSalesText(result);
  if (taxable) lines.push(taxable);
  return lines.join('\n');
}

/** The wire under step 5: "$14,710 invested, $90 cash". */
export function investedLabel(result: RebalanceResultV2): string {
  const invested = result.trace.after.reduce((sum, g) => sum + g.investedTotal, 0);
  return `${money(invested)} invested, ${money(result.cashLeftover)} cash`;
}

// ---------------------------------------------------------------------------
// Step 6: after
// ---------------------------------------------------------------------------

export interface AfterRow {
  assetClass: AssetClass;
  label: string;
  /** The share after, 0..1, for the bar. */
  fraction: number;
  /** The target, 0..1 (0: no tick). */
  target: number;
  /** "56.1%". */
  share: string;
  /** "55%", or "no target". */
  targetText: string;
  lines: TraceLine[];
}

/** One row per class after the trades, in canonical class order. */
export function afterRows(trace: RebalanceTrace, customs: readonly CustomAssetClass[] = []): AfterRow[] {
  return trace.after.flatMap((group) => {
    const byClass = new Map(group.classes.map((c) => [c.assetClass, c]));
    return classOrder(Array.from(byClass.keys()), customs).map((cls): AfterRow => {
      const c = byClass.get(cls)!;
      const label = classShortLabel(cls, customs);
      return {
        assetClass: cls,
        label,
        fraction: c.fraction,
        target: c.targetFraction,
        share: allocationPercent(c.fraction),
        targetText: c.targetFraction > 0 ? targetPercent(c.targetFraction) : 'no target',
        lines:
          group.investedTotal > 0
            ? [{ expression: `${money(c.dollars)} / ${money(group.investedTotal)}`, result: allocationPercent(c.fraction) }]
            : ['nothing invested'],
      };
    });
  });
}

/** The step 6 header: "off target 70.5% -> 2.2%". */
export function driftLabel(result: RebalanceResultV2): string {
  return `off target ${allocationPercent(result.totalDriftBefore)} -> ${allocationPercent(result.totalDriftAfter)}`;
}

/** The step 6 math under the per-class lines. */
export function driftLine(result: RebalanceResultV2): TraceLine {
  return {
    expression: 'off target = sum of |share - target|',
    result: `${allocationPercent(result.totalDriftBefore)} -> ${allocationPercent(result.totalDriftAfter)}`,
  };
}
