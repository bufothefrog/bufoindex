'use client';

import React, { useEffect, useMemo } from 'react';
import { Flow, FlowWire, ShowMathToggle, type MathLine } from '@/components/flow';
import CalculatorScope from '@/components/calculators/shared/CalculatorScope';
import { useCalculatorBootstrap } from '@/components/calculators/shared/useCalculatorBootstrap';
import { useCalculatorValues } from '@/components/calculators/shared/useCalculatorValues';
import {
  addAccountRow,
  listHoldingsInstead,
  removeAccountRow,
  setAccountBalance,
  setAccountField,
  setHoldsEmergencyFund,
  setNewCash,
} from '@/lib/calculators/portfolio/accountWrites';
import {
  ALLOW_TAXABLE_SELLING_PATH,
  CLASS_TARGETS_PATH,
  HOLDINGS_PATH,
  MODE_PATH,
  SHOW_PLACEMENT_ADVICE_PATH,
  classTargetsError,
  classTargetsFor,
  engineAccounts,
  engineHoldings,
  engineSecurities,
} from '@/lib/calculators/portfolio/bindings';
import { PORTFOLIO_CALCULATOR } from '@/lib/calculators/portfolio/definition';
import { placementSuggestions } from '@/lib/calculators/portfolio/placement';
import {
  linkHoldingByTicker,
  linkHoldingToSecurity,
  portfolioWrites,
  readPortfolio,
  removeHolding,
  updateHolding,
  updateSecurity,
  type Portfolio,
} from '@/lib/calculators/portfolio/reducers';
import {
  addClassWrites,
  addCustomClassWrites,
  addableClasses,
  presetWrites,
  removeClassWrites,
  targetMixOf,
  targetSliders,
  targetWrites,
} from '@/lib/calculators/portfolio/targets';
import {
  afterRows,
  cashSumLine,
  classLabel,
  classOrder,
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
import type { AssetClass } from '@/lib/calculations/portfolioRebalancing';
import { makeGet } from '@/lib/fields/paths';
import type { Get, Write } from '@/lib/fields/types';
import {
  ACCOUNT_KINDS,
  ACCOUNT_PATHS,
  accountDisplayName,
  accountLabels,
  accountsInEffect,
  newCashFor,
  normalNewCash,
  rebalanceCandidates,
} from '@/lib/profile/accounts';
import { listRows } from '@/lib/fields/runtime';
import { withDerivedValues } from '@/lib/profile/derived';
import { usePortfolioRebalancingStore } from '@/lib/store/portfolioRebalancingStore';
import { usePreferencesStore } from '@/lib/store/preferencesStore';
import { useProfileStore } from '@/lib/store/profileStore';
import AfterStep from './AfterStep';
import HoldingsStep, { type EditAccount, type HoldingsAccount, type HoldingsActions } from './HoldingsStep';
import NewCashStep from './NewCashStep';
import { Chip } from '@/components/flow';
import PlacementStep from './PlacementStep';
import PlanStep from './PlanStep';
import ShortfallStep from './ShortfallStep';
import TargetMixStep from './TargetMixStep';

const store = usePortfolioRebalancingStore;

/**
 * A get over the profile as it is now, for writes made from deferred
 * callbacks (the ticker commits on blur after a later render).
 */
function currentGet(): Get {
  return makeGet(withDerivedValues(useProfileStore.getState().profile));
}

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
  const typedCash = new Map(listRows(get(ACCOUNT_PATHS.newCash)).map((row) => [row.id, row.amount]));
  const cashAccounts = rebalanceCandidates(get).map((account) => {
    const amount = newCashFor(get, account.id);
    const normal = normalNewCash(get, account.id);
    return {
      id: account.id,
      name: labels.get(account.id) ?? accountDisplayName(account),
      amount,
      auto: typedCash.has(account.id) && normal > 0 && normal !== amount ? money(normal) : null,
    };
  });

  const commit = (writes: Write[]) => {
    if (writes.length > 0) write(writes);
  };
  /** Applies one reducer to the portfolio lists as they are now and writes the lists it changed. */
  const update = (reduce: (portfolio: Portfolio) => Portfolio) => {
    const before = readPortfolio(currentGet());
    commit(portfolioWrites(before, reduce(before)));
  };

  const portfolio = readPortfolio(get);
  const customs = portfolio.customAssetClasses;
  const editAccounts: EditAccount[] = accountsInEffect(get).rows.map((account) => {
    const treatment = ACCOUNT_KINDS[account.kind].taxTreatment;
    return {
      id: account.id,
      label: labels.get(account.id) ?? accountDisplayName(account),
      name: account.name,
      kind: account.kind,
      tag: treatment ? taxTag(treatment) : null,
      balance: account.balance,
      holdsEmergencyFund: account.holdsEmergencyFund,
      holdings: portfolio.holdings
        .filter((h) => h.accountId === account.id)
        .map((h) => {
          const security = portfolio.securities.find((s) => s.id === h.securityId);
          const assetClass = security?.assetClass ?? 'other';
          return {
            id: h.id,
            securityId: h.securityId,
            ticker: security?.ticker ?? '',
            shares: h.shares,
            price: security?.price ?? 0,
            assetClass,
            assetClassLabel: classLabel(assetClass, customs),
          };
        }),
    };
  });
  const tickerOptions = portfolio.securities
    .filter((s) => s.ticker.trim() !== '')
    .map((s) => ({ id: s.id, ticker: s.ticker, price: s.price }));
  const classOptions = classOrder(
    Array.from(
      new Set<AssetClass>([
        ...sliders.map((s) => s.assetClass),
        ...(classTargetsFor(get) ?? []).filter((t) => t.accountId === null).map((t) => t.assetClass),
        ...customs.map((c) => c.id),
      ])
    ),
    customs
  ).map((value) => ({ value, label: classLabel(value, customs) }));

  const holdingsActions: HoldingsActions = {
    addAccount: (kind) => commit(addAccountRow(currentGet(), kind).writes),
    removeAccount: (id) => commit(removeAccountRow(currentGet(), id)),
    renameAccount: (id, name) => commit(setAccountField(currentGet(), id, { name })),
    setKind: (id, kind) => commit(setAccountField(currentGet(), id, { kind })),
    setBalance: (id, balance) => commit(setAccountBalance(currentGet(), id, balance)),
    setEmergencyFund: (id, on) => commit(setHoldsEmergencyFund(currentGet(), id, on)),
    addHolding: (id) => commit(listHoldingsInstead(currentGet(), id)),
    removeHolding: (id) => update((p) => removeHolding(p, id)),
    setShares: (id, shares) => update((p) => updateHolding(p, id, { shares })),
    setPrice: (securityId, price) => update((p) => updateSecurity(p, securityId, { price })),
    setClass: (securityId, assetClass) => update((p) => updateSecurity(p, securityId, { assetClass })),
    commitTicker: (id, ticker) => update((p) => linkHoldingByTicker(p, id, ticker)),
    linkSecurity: (id, securityId) => update((p) => linkHoldingToSecurity(p, id, securityId)),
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
      planMath: planMathLines(results, plan) as MathLine[],
      afterMath: [...after.flatMap((row) => labelled(row.label, row.lines)), driftLine(results)] as MathLine[],
      suggestions: inputs.showPlacementAdvice ? placementSuggestions(inputs) : null,
    };
  }, [valid, results, inputs]);

  return (
    <CalculatorScope id="portfolio">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-title-sm font-bold tracking-[-0.03em] sm:text-title">
          {totalCash > 0 ? `What should my ${money(totalCash)} buy?` : 'What should I trade?'}
        </h1>
        <ShowMathToggle checked={showMath} onCheckedChange={setShowMath} />
      </div>
      <div role="group" aria-label="Settings" className="mt-3.5 mb-6 flex flex-wrap gap-2">
        <Chip
          aria-describedby="mode-chip-hint"
          onClick={() => commit([{ path: MODE_PATH, value: mode === 'fractional' ? 'whole' : 'fractional' }])}
        >
          {mode === 'fractional' ? 'Fractional shares' : 'Whole shares'}
        </Chip>
        <span id="mode-chip-hint" className="sr-only">
          {mode === 'fractional' ? 'Switches to whole shares' : 'Switches to fractional shares'}
        </span>
        <Chip pressed={allowTaxableSelling} onClick={() => commit([{ path: ALLOW_TAXABLE_SELLING_PATH, value: !allowTaxableSelling }])}>
          {allowTaxableSelling ? 'Taxable selling on' : 'Taxable selling off'}
        </Chip>
        <Chip pressed={showPlacement} onClick={() => commit([{ path: SHOW_PLACEMENT_ADVICE_PATH, value: !showPlacement }])}>
          {showPlacement ? 'Placement advice on' : 'Placement advice off'}
        </Chip>
      </div>

      <div className="max-w-[720px]">
        <Flow aria-label="Rebalancing steps" pulse={results}>
          <TargetMixStep
            mix={mix}
            sliders={sliders}
            error={targetsError}
            showMath={showMath}
            onPreset={(next) => commit(presetWrites(get, next))}
            onTarget={(assetClass, fraction) => commit(targetWrites(get, assetClass, fraction))}
            addable={addableClasses(get)}
            onAddClass={(assetClass) => commit(addClassWrites(currentGet(), assetClass))}
            onAddCustomClass={(label) => commit(addCustomClassWrites(currentGet(), label))}
            onRemoveClass={(assetClass) => commit(removeClassWrites(currentGet(), assetClass))}
          />
          <FlowWire />
          <HoldingsStep
            accounts={holdingsAccounts}
            editAccounts={editAccounts}
            tickerOptions={tickerOptions}
            classOptions={classOptions}
            error={errors[HOLDINGS_PATH]}
            actions={holdingsActions}
            mathLines={view?.heldMath ?? null}
            showMath={showMath}
          />
          <FlowWire label={view?.group ? heldLabel(view.group) : undefined} />
          <NewCashStep
            accounts={cashAccounts}
            onChange={(accountId, amount) => commit(setNewCash(get, accountId, amount))}
            onAuto={(accountId) => commit(setNewCash(currentGet(), accountId, null))}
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
    </CalculatorScope>
  );
}
