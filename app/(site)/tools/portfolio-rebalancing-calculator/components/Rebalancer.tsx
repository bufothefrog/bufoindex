'use client';

import React, { useEffect, useMemo } from 'react';
import { Flow, FlowWire, ShowMathToggle, type MathLine } from '@/components/flow';
import { useCalculatorBootstrap } from '@/components/calculators/shared/useCalculatorBootstrap';
import { useCalculatorValues } from '@/components/calculators/shared/useCalculatorValues';
import { setNewCash } from '@/lib/calculators/portfolio/accountWrites';
import {
  ALLOW_TAXABLE_SELLING_PATH,
  CLASS_TARGETS_PATH,
  MODE_PATH,
  SHOW_PLACEMENT_ADVICE_PATH,
  classTargetsError,
  engineAccounts,
  engineHoldings,
  engineSecurities,
} from '@/lib/calculators/portfolio/bindings';
import { PORTFOLIO_CALCULATOR } from '@/lib/calculators/portfolio/definition';
import { placementSuggestions } from '@/lib/calculators/portfolio/placement';
import { presetWrites, targetMixOf, targetSliders, targetWrites } from '@/lib/calculators/portfolio/targets';
import {
  afterRows,
  cashSumLine,
  combinedLabel,
  driftLabel,
  driftLine,
  gapRows,
  hasTrades,
  heldLabel,
  heldSumLine,
  investedLabel,
  labelled,
  money,
  planAccounts,
  planMathLines,
  planText,
  taxTag,
  taxableSalesText,
} from '@/lib/calculators/portfolio/traceLines';
import type { Write } from '@/lib/fields/types';
import { accountDisplayName, accountLabels, newCashFor, rebalanceCandidates } from '@/lib/profile/accounts';
import { usePortfolioRebalancingStore } from '@/lib/store/portfolioRebalancingStore';
import { usePreferencesStore } from '@/lib/store/preferencesStore';
import AfterStep from './AfterStep';
import HoldingsStep, { type HoldingsAccount } from './HoldingsStep';
import NewCashStep from './NewCashStep';
import { Chip } from './parts';
import PlacementStep from './PlacementStep';
import PlanStep from './PlanStep';
import ShortfallStep from './ShortfallStep';
import TargetMixStep from './TargetMixStep';

const store = usePortfolioRebalancingStore;

/** The line that stands in for steps 4 to 7 while the engine's checks fail. */
function fixLine(errors: Record<string, string>): string {
  if (CLASS_TARGETS_PATH in errors) return 'Set the targets to total 100% to see the trades.';
  return Object.values(errors)[0];
}

/**
 * The portfolio rebalancer as a flow of seven steps (the approved Round 6
 * artboard). Inputs live in the shared profile and every edit writes through
 * to it; the run store rebalances on each change. Steps 4 to 7 and every
 * figure in the math print the engine's result and its trace; nothing here
 * recomputes them.
 */
export default function Rebalancer() {
  const { ready } = useCalculatorBootstrap(PORTFOLIO_CALCULATOR, store);
  const { values, get, write } = useCalculatorValues();
  const results = store((s) => s.results);
  const inputs = store((s) => s.inputs);
  const errors = store((s) => s.errors);
  const stale = store((s) => s.stale);
  const showMath = usePreferencesStore((s) => s.showMath);
  const setShowMath = usePreferencesStore((s) => s.setShowMath);

  useEffect(() => {
    if (ready) store.getState().submit(values);
  }, [ready, values]);

  const accounts = useMemo(() => engineAccounts(get), [get]);
  const totalCash = accounts.reduce((sum, a) => sum + a.deposit, 0);
  const mode = get(MODE_PATH);
  const allowTaxableSelling = get(ALLOW_TAXABLE_SELLING_PATH) === true;
  const showPlacement = get(SHOW_PLACEMENT_ADVICE_PATH) === true;
  const mix = targetMixOf(get);
  const sliders = targetSliders(get);
  const targetsError = classTargetsError(get);

  const holdingsAccounts = useMemo((): HoldingsAccount[] => {
    const securities = new Map(engineSecurities(get).map((s) => [s.id, s]));
    const holdings = engineHoldings(get);
    return accounts.map((account) => ({
      id: account.id,
      name: account.name,
      tag: taxTag(account.accountType),
      holdings: holdings
        .filter((h) => h.accountId === account.id)
        .map((h) => {
          const security = securities.get(h.securityId);
          return { id: h.id, ticker: security?.ticker ?? '', shares: h.shares, price: security?.price ?? 0 };
        }),
    }));
  }, [accounts, get]);

  const labels = accountLabels(get);
  const cashAccounts = rebalanceCandidates(get).map((account) => ({
    id: account.id,
    name: labels.get(account.id) ?? accountDisplayName(account),
    amount: newCashFor(get, account.id),
  }));

  const commit = (writes: Write[]) => {
    if (writes.length > 0) write(writes);
  };

  const valid = ready && results !== null && inputs !== null && !stale && Object.keys(errors).length === 0;
  const view = useMemo(() => {
    if (!valid || !results || !inputs) return null;
    const customs = inputs.customAssetClasses ?? [];
    const group = results.trace.groups[0];
    const plan = planAccounts(results, customs);
    const after = afterRows(results.trace, customs);
    const gaps = group ? gapRows(group, customs) : [];
    const taxable = taxableSalesText(results);
    return {
      group,
      gaps,
      plan,
      after,
      taxable,
      trades: hasTrades(results),
      copyText: planText(plan, results),
      invested: investedLabel(results),
      drift: driftLabel(results),
      heldMath: group
        ? [
            heldSumLine(
              results.accounts.flatMap((a) => a.holdings.filter((h) => h.currentValue > 0).map((h) => h.currentValue)),
              group
            ),
          ]
        : null,
      cashMath: group ? [cashSumLine(results.trace, group)] : null,
      planMath: [...planMathLines(plan), ...(taxable ? [taxable] : [])] as MathLine[],
      afterMath: [...after.flatMap((row) => labelled(row.label, row.lines)), driftLine(results)] as MathLine[],
      suggestions: inputs.showPlacementAdvice ? placementSuggestions(inputs) : null,
    };
  }, [valid, results, inputs]);

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-title-sm font-bold tracking-[-0.03em] sm:text-title">
          {totalCash > 0 ? `What should my ${money(totalCash)} buy?` : 'What should I trade?'}
        </h1>
        <ShowMathToggle checked={showMath} onCheckedChange={setShowMath} />
      </div>
      <div role="group" aria-label="Settings" className="mt-3.5 mb-6 flex flex-wrap gap-2">
        <Chip pressed={mode === 'fractional'} onClick={() => commit([{ path: MODE_PATH, value: mode === 'fractional' ? 'whole' : 'fractional' }])}>
          {mode === 'fractional' ? 'Fractional shares' : 'Whole shares'}
        </Chip>
        <Chip pressed={allowTaxableSelling} onClick={() => commit([{ path: ALLOW_TAXABLE_SELLING_PATH, value: !allowTaxableSelling }])}>
          {allowTaxableSelling ? 'Taxable selling on' : 'Taxable selling off'}
        </Chip>
        <Chip pressed={showPlacement} onClick={() => commit([{ path: SHOW_PLACEMENT_ADVICE_PATH, value: !showPlacement }])}>
          {showPlacement ? 'Placement advice on' : 'Placement advice off'}
        </Chip>
      </div>

      <div className="max-w-[720px]">
        <Flow aria-label="Rebalancing steps">
          <TargetMixStep
            mix={mix}
            sliders={sliders}
            error={targetsError}
            showMath={showMath}
            onPreset={(next) => commit(presetWrites(get, next))}
            onTarget={(assetClass, fraction) => commit(targetWrites(get, assetClass, fraction))}
          />
          <FlowWire />
          <HoldingsStep accounts={holdingsAccounts} mathLines={view?.heldMath ?? null} showMath={showMath} />
          <FlowWire label={view?.group ? heldLabel(view.group) : undefined} />
          <NewCashStep
            accounts={cashAccounts}
            onChange={(accountId, amount) => commit(setNewCash(get, accountId, amount))}
            mathLines={view?.cashMath ?? null}
            showMath={showMath}
          />
          {view ? (
            <>
              <FlowWire label={view.group ? combinedLabel(view.group) : undefined} />
              <ShortfallStep rows={view.gaps} showMath={showMath} />
              <FlowWire />
              <PlanStep
                accounts={view.plan}
                hasTrades={view.trades}
                taxableSales={view.taxable}
                copyText={view.copyText}
                mathLines={view.planMath}
                showMath={showMath}
              />
              <FlowWire label={view.invested} />
              <AfterStep rows={view.after} drift={view.drift} mathLines={view.afterMath} showMath={showMath} />
              {view.suggestions && (
                <>
                  <FlowWire />
                  <PlacementStep suggestions={view.suggestions} />
                </>
              )}
            </>
          ) : (
            <li role="status" className="mt-6 text-row">
              {ready && Object.keys(errors).length > 0 ? fixLine(errors) : <span className="sr-only">Loading results</span>}
            </li>
          )}
        </Flow>
      </div>
    </>
  );
}
