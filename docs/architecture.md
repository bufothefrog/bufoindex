# BufoIndex Architecture

How the pieces fit together, and why they're shaped the way they are. Written for an engineer skimming the repo; the running app is at https://bufoindex.com.

## The one design rule: pure calculations

All financial logic lives in `lib/calculations/` as pure TypeScript. No React, no DOM, no storage, no I/O — a calculation module takes a typed inputs object and returns a typed results object, deterministically.

Why:

- **Testability.** Every formula can be asserted against hand-computed values in `test/lib/calculations/` without mounting a component or mocking a browser. Numbers are the product here, so the test suite is mostly numeric assertions.
- **Auditability.** The retirement calculator publishes a methodology page (`/tools/retirement-calculator/methodology`) rendering the actual formulas via `lib/formulas/`. That's only honest if the display formulas and the executed code sit next to each other and share constants. KaTeX turns the formulas into HTML on the server (`components/methodology/renderLatex.ts`), so the page is static and ships no KaTeX JavaScript. The page prints the math only: `renderFormula` keeps the registry's display fields and drops `functionName`, `filePath` and the source lines that point into the code, so no function name, file path or link to the code reaches the HTML.
- **Separation of drift-prone data.** Figures that change annually (tax brackets, contribution limits, state rates) live in `lib/constants/` — `irs-2026.ts` and `states-2026.ts` carry source citations (IRS revenue procedures, state statutes) so an update is a one-file diff.

Components call into the calculation layer through each calculator's definition (`lib/calculators/<id>/definition.ts`); the shared profile holds the inputs and a run store per calculator orchestrates recalculation (see below). Nothing in `components/` computes money.

## Monte Carlo engine

The retirement simulation lives in `lib/calculations/retirement.ts`, with randomness from `lib/utils/random.ts`:

- `createSeededRng(seed)` — a Numerical Recipes LCG (`state * 1664525 + 1013904223 mod 2^32`) returning uniform values in [0, 1). It's a local closure, not a `Math.random` patch.
- `boxMullerRandom(mean, stdDev, rng)` — Box–Muller transform over two uniform draws, with a do/while guard against `log(0)`.

`runMonteCarloSimulation` defaults to 1,000 runs and a **fixed seed (`20260812`)**. Reproducibility is the point: the same inputs always produce the same success probability, so every viewer with the same profile sees the same numbers, regression tests can assert exact probabilities, and a user tweaking one input sees the effect of that input rather than sampling noise.

What is and isn't randomized:

- **Accumulation phase: deterministic.** The balance at retirement comes from `calculateProjectedBalance`: the starting balance grows at (1 + r) a year, and the contributions grow as two streams, a monthly stream at month end and a yearly stream at the start of each simulated year (see "Contribution timing" below), both at the monthly rate `monthlyRateOf(r)` = (1 + r)^(1/12) - 1. Under the TDF profile an age-based glide path blends stock/bond return assumptions and sets r year by year.
- **Per-year schedules: deterministic.** Withdrawals (target income + healthcare − Social Security, floored at 0), mean returns, and volatilities are precomputed once per retirement year. Under the TDF profile the mean/volatility follow the glide path; custom profiles use user-supplied values.
- **Retirement-phase returns: randomized.** Each simulated path draws one normal annual return per year, applies it, subtracts that year's withdrawal, and fails if the balance hits zero before life expectancy. The success probability is `successfulPaths / runs`.

## Contribution timing

The traditional IRA, Roth IRA and taxable parts of Auto monthly investing can each be paid monthly (the default) or once a year, at the start of each simulated year. The shared helper is `lib/calculations/contributionSchedule.ts` (pure, no imports): `ContributionTiming`, `ContributionSchedule` ({ monthly: dollars per month, yearStart: dollars per year }), `monthlyRateOf`, `splitSchedule`, `yearStartShareOf`, `growOneYear`, `scheduleFutureValue`, `scheduleFactor` and `yearStartDeposit`.

- **Where it is set.** Three profile leaves, `ira.traditionalTiming`, `ira.rothTiming` and `investing.taxableTiming` (default `'monthly'`; a stored profile without them normalizes to `'monthly'`, the profile stays version 3). Their FieldSpecs (`IRA_TRADITIONAL_TIMING`, `IRA_ROTH_TIMING`, `TAXABLE_TIMING` in `lib/calculators/retirement/fields.ts`) sit on the retirement form's calculator-only 'monthly-investing' screen, so they show only on the calculator page. Each shows only on Auto and only while its part is in use.
- **The one reader.** `yearStartInvesting(get)` (`lib/profile/accounts.ts`) returns the dollars per year that land at the start of each year: round2(12 x the sum of the parts whose leaf is `'yearStart'`). The retirement binding feeds it to `RetirementInputs.yearStartSavings`; `monthlySavings` stays the total monthly-equivalent contribution. Every retirement-side reader (the page, the worker, the savings-rate markers) gets it from that binding. 401(k), match and HSA are payroll money and always monthly.
- **Custom.** A Custom monthly investing figure (`investing.monthlyContribution` is a number) is all monthly: `yearStartInvesting` returns 0 and the three controls are hidden.
- **Month 0.** The simulation has no calendar. Simulated year k covers months [12k, 12k + 12) from today, so the first yearly amount lands at month 0, then every 12 months; N years get N yearly amounts, the same dollars as 12N monthly amounts. This year's deposit, if already made, is in today's balance, and the month-0 amount stands for next year's, placed up to 11 months early (up to +7.3% on the yearly stream at 8%). Retirement ages are whole, so no yearly amount lands at retirement and the last one grows a full year.
- **Proration.** Where the horizon ends inside a year (the leverage engine, or a fractional age in the custom closed form), the last yearly amount is prorated: yearStart x months left / 12 (`yearStartDeposit`, `scheduleFutureValue`), so both timings put in the same total.
- **Placement per engine.** Retirement and the paycheck projections place monthly money at the END of each month (per year: add the yearly amount, then 12 times grow and add the monthly amount). The leverage engine places money at the START of each month: in month m the monthly stream does dca = (dca + c) x G_m and the start-of-year stream ys = (ys + yearStartDeposit(12c, m - 1, months)) x G_m. Both placements are kept from before, so a visitor with every part monthly sees the same numbers.
- **Solvers.** The savings-rate curve takes the share of the yearly total that lands at the start of the year from `yearStartShareOf(monthlySavings, yearStartSavings)`, assumes the same share at every saving level, and projects 1 a month on that schedule through the engine's own `calculateProjectedBalance` (see "The savings-rate curve" below). Minimum savings solves for the monthly part with the yearly part kept as it is.
- **The leverage card** always computes both timings: monthly (the headline, chart and tails) and the same yearly amount at the start of each year (the comparison row). The paycheck allocator does not read the timing leaves.

**One monthly-rate convention.** Wherever a balance compounds monthly, i = `monthlyRateOf(r)` = (1 + r)^(1/12) - 1, so twelve months compound to exactly 1 + r, the rule that also grows the starting balance, and monthly and yearly streams are compared at the same annual rate. Every place that turns a yearly return into a monthly one:

1. `retirement.ts` `calculateProjectedBalanceTDF`: effective, via `growOneYear`.
2. `retirement.ts` `calculateProjectedBalance` (custom): effective, via `scheduleFutureValue`.
3. `retirement.ts` `calculateRetirementAnalysis`, TDF `netWorthByAge` loop: effective, via `growOneYear`.
4. `retirement.ts` `calculateRetirementAnalysis`, custom `netWorthByAge`: effective, via `scheduleFutureValue`.
5. `retirement.ts` `calculateMinimumSavingsNeeded`: effective.
6. `leverageComparison.ts` `simulateDcaComparison`: the same rule in log space, (ln(1 + mu) - sigma^2 / 2) / 12.
7. `savingsRate.ts` `requiredSavingsCurve`: effective since PR 5 (r / 12 before); since the agreement fix it projects through `calculateProjectedBalance`, so items 1 and 2 cover it.
8. `analysis.ts` `calculateTwentyYearDebtOpportunityCost`: effective since PR 5 (r / 12 before).
9. `projections.ts` `projectTenYearNetWorth` and `calculateFIAge`: each yearly stream is 12 end-of-month deposits at `monthlyRateOf(r)` since PR 5 (one deposit at year end before).

Not compounding, so they stay a plain / 12: monthly shares of annual dollar figures (`analysis.ts`, `optimization.ts`, the `core.ts` bonus). Compounding yearly with no monthly rate: `futureValueOfAnnuity` in the Conservative legacy, `core.ts` `calculateCompoundGrowth` and `analysis.ts` `calculateCompoundOpportunityCost`. The methodology page's "Contribution Timing" entry shows the formula and a worked example.

## The savings-rate curve

Step 7 of the retirement page ("If I save more or less") plots `requiredSavingsCurve` (`lib/calculations/savingsRate.ts`): for each retirement age A from the later of 45 and ten years out, up to 70, the level monthly saving whose balance at A equals the Need step 4 shows for A, and that saving x 12 over today's pay.

- **One dollar basis: nominal**, the basis the engine computes Need and Have in. Need at A = target income x (1 + inflation)^(A - age) / 4% (`calculateRequiredBalance`, as `calculateRetirementAnalysis` builds it). Step 4 shows both divided by the same inflation factor in today's mode, so the comparison does not depend on the mode.
- **The engine's own growth.** Have at A is `calculateProjectedBalance` (`lib/calculations/retirement.ts`, typed on `AccumulationInputs`) with A as the retirement age: the custom accumulation return, or on a target-date plan the glide-path return of each year's age (`calculateTDFReturnForAge`); no fees; contributions flat in nominal dollars on the contribution schedule. The projection is linear in the saving, so the curve calls it twice (today's balance with no saving, and 1 a month with no balance) and solves saving = (Need - first) / second.
- **Deterministic agreement.** The engine's accumulation has no randomness (the Monte Carlo runs start at retirement), so running the engine with the curve's saving at the plan's own age gives a Have equal to the Need to rounding; `test/lib/calculations/savingsRateAgreement.test.ts` checks it to one part in a billion.
- **Shared gap.** The Need leaves out Social Security and healthcare, as step 4's does (docs/open-items.md).
- **Display.** `savingsRateMarkers.ts` beside the page reads the curve (each point carries its need, the growth of today's balance, the growth of 1 a month and the first and last yearly return) and prints the planned age worked through under Show math, then every age.

## Social Security Auto estimate

The retirement calculator's Social Security benefit (`retirementIncome.socialSecurityBenefit`) is nullable: `null`, the default, is Auto, and a number is the visitor's own (Custom) yearly benefit.

- **What Auto computes.** `estimateSocialSecurityBenefit(yearlyPay)` (`lib/calculations/socialSecurityEstimate.ts`, pure) applies the SSA primary insurance amount formula: average indexed monthly earnings = yearly gross pay, floored at 0 and capped at the contribution and benefit base, divided by 12; the monthly benefit at full retirement age = 90% of those earnings up to the first bend point, plus 32% of the part between the two bend points, plus 15% of the part above the second; the yearly benefit is that times 12, in today's dollars and not rounded. A NaN pay figure gives 0.
- **Which constants.** `lib/constants/social-security-2026.ts`: the 2026 bend points 1,286 and 7,749 (`PIA_FIRST_BEND_POINT_2026`, `PIA_SECOND_BEND_POINT_2026`), the factors 0.9, 0.32 and 0.15 (`PIA_FACTORS`) and the 2026 base of 184,500 (`CONTRIBUTION_AND_BENEFIT_BASE_2026`), with their SSA sources.
- **From which inputs.** Only yearly gross pay: `yearlyGrossPay(get)` (`lib/calculators/retirement/income.ts`) annualizes the profile's gross pay per paycheck by its pay frequency, the same figure the retirement engine reads as `currentIncome`; a bonus is not counted. Current pay stands for the 35-year earnings average, the benefit is one worker's own, and a joint filer's pay counts as one worker's pay (no spousal or survivor benefit); the methodology page's "Social Security Benefit Estimate" entry states these limits. The default profile ($4,000 every two weeks, 104,000 a year) gets 40,359 a year.
- **Where Auto and a typed value meet.** `lib/calculators/retirement/socialSecurity.ts` is the one place the leaf becomes a number: `resolveSocialSecurityBenefit(get)` returns the stored number when the leaf holds one, else `estimatedSocialSecurityBenefit(get)`, the estimate rounded to the whole dollar (a pay figure that is not finite counts as 0). The retirement binding feeds it to the engine's `socialSecurityBenefit` (so the page and the worker both use it), and the retirement page's Social Security row (step 3, `app/(site)/tools/retirement-calculator/components/OtherIncomeStep.tsx`) reads it too: its slider shows the estimate while the leaf is Auto (an "auto" tag on the row), a typed figure makes it Custom, and "Auto $X" goes back. The field (`SOCIAL_SECURITY_BENEFIT` in `lib/calculators/retirement/fields.ts`) shows Auto as "Estimate from your pay" with the figure, and switching to Custom starts from the estimate.
- **In the engine.** The benefit is the yearly amount at full retirement age (67). `calculateSocialSecurityBenefit` (`lib/calculations/retirement.ts`) reduces it for claiming before 67 and adds delayed credits after 67; from the claiming age on, it grows with inflation and offsets that year's withdrawal.
- **Stored profiles.** A stored profile whose benefit is not in `provided` (for example the old fixed 30,000 default never confirmed) loads as Auto (`UNANSWERED_LOADS_AS` in `lib/profile/defaults.ts`); an answered number, 0 included, is kept.

## Paycheck allocator

- **One emergency step.** `calculateEmergencyFundCompletion` (`lib/calculations/optimization.ts`, priority 4, after the employer match and high-interest debt) funds `cash.targetMonths` x necessary expenses (3 by default) and is skipped only when the target is 0 or met. There is no separate one-month step. Minimum debt payments belong in must-pay costs (the field's help text), so the debt step before it gives the highest-rate debt over 7% all the money left, capped at that debt's balance less one minimum payment per paycheck, and only what that cap leaves flows on to the emergency step.
- **Net worth.** `estimateCurrentNetWorth` (`lib/calculations/projections.ts`) = max(0, emergency fund + `preferences.investedBalance` - debts). The paycheck binding fills `investedBalance` from `investedBalance(get)` (every account in effect except emergency-fund accounts, the IRAs included); when the field is absent, the traditional and Roth IRA balances stand in.
- **Ten-year projection.** Each yearly stream is 12 end-of-month deposits at `monthlyRateOf(r)`; the FI age is n = ln((T - W) x 12 x i / A + 1) / ln(1 + r), with W's own growth left out.
- **The paycheck page** (`app/(site)/tools/paycheck-allocator/`). A seven-step flow: Paycheck and Spending (sliders; a bonus behind "+ Add bonus"), Accounts, In order, Do this each paycheck (the yellow result with Copy), In 10 years and Set it up at work (closed until Open). Every figure and math line comes from `result.trace` (`lib/calculations/paycheckTrace.ts`) through `lib/calculators/paycheck/traceLines.ts`; step 4's tags come from what the engine did (`rowTag`: skipped as not available or for income is None, no room or no target is Full, otherwise the status rule's tag), and notes that belong to no step are Note rows (`noteRows`). Step 3's rows, summaries and add/remove writes are `lib/calculators/paycheck/accountRows.ts`; a row opens in place, one at a time, with at most three sliders showing (the 401(k)'s Roth part appears only with Split; a debt shows Extra payment and the deductible chip behind More). The setting chips (pay frequency, filing status and state, age, assumptions) each open one panel under the row; the dollars chip switches the shared display preference, and step 6 divides by (1 + 3%)^10 for today's dollars (display only, `TenYearDisplay`). Step 7 prints `payrollSetup` (`lib/calculators/paycheck/payrollSetup.ts`). Money fields have no upper bound, so their sliders are `MoneySliderRow` (`components/flow`): the slider spans twice the amount, at least a floor per field, and grows when a typed amount passes it.
- **The retirement page** (`app/(site)/tools/retirement-calculator/`). An eight-step flow: Today (a Saved row that opens in place to the invested accounts' balances, the emergency fund left out as `investedBalance` does; Each month with its Auto and, on Auto, the once-a-year timing of the IRA and taxable parts; Pay a year), Retirement (retire at, spend a year, plan to age; the two age rules print their message on the step), Other income (Social Security with the claiming-age chips and the benefit at full retirement age, Auto from pay; healthcare, own figure or the estimate by age), At 65 (need against have), Does it last (the yellow result with Copy and one What if row per alternative the engine generated, no tones and no advice), Year by year (the balance by age with the key points numbered on the chart and named under it), If I save more or less (the savings-rate curve, closed until Open) and How it is computed (a link to the methodology page beside it). Every figure and math line comes from `result.trace` (`lib/calculations/retirementTrace.ts`) through `lib/calculators/retirement/traceLines.ts`; the words that come from the profile (title, chips, the Saved row, the line that stands in for the results while a rule fails) are `lib/calculators/retirement/pageText.ts`. Step 7's curve, markers and lines are `components/savingsRateMarkers.ts` over `lib/calculations/savingsRate.ts`. While a newer run is pending the last results stay and step 5 says "updating".
- **The methodology page** (`app/(site)/tools/retirement-calculator/methodology/`, a server component over `components/methodology/`). A pill back to the calculator, the title, one jump chip per category (`Core 4`, `Intermediate 4`, `Advanced 2`, `Assumptions 1`, counts from the registry; in-page anchors, no filter), then a section per category with one card per formula in the registry's order (`FormulaCard`): name and Copy (the LaTeX), the description, the formula in a hairline box that scrolls sideways inside itself, the variables (symbol, description, unit and constraint) and the chips Why, Example, Sources, Assumptions and Limitations, which open one panel at a time inside the card (`FormulaChips`, the only client code beside Copy; a chip with nothing to show is left out). Example inputs show each variable's symbol, figures go through `formatCount`.

## Shared profile and run stores

There is no backend and no URL-hash sharing: a link into a calculator is its bare path (`calculatorHref` in `lib/calculators/registry.ts`), the page drops any query or hash on arrival (`useCalculatorBootstrap`), and old share links are not supported. Inputs live in one place, the shared financial profile.

- **Profile.** `FinancialProfile` (`lib/profile/types.ts`) holds every input any calculator uses. `lib/store/profileStore.ts` persists it to localStorage (key `bufo-profile`, version 3; every payload goes through `lib/profile/migrate.ts`: a payload older than version 3 first goes through the v2 to v3 account migration described under "Accounts" below, then every payload is normalized against the current defaults, so it loads with every leaf that still exists; a payload newer than 3 is read and never written back). Each saved answer is listed in `provided`. Calculator edits write through to the profile. Three leaves have a derived typical value while unanswered (the emergency fund balance, the target retirement income and the HSA coverage): `withDerivedValues` (`lib/profile/derived.ts`) fills them from the answers, and every reader that turns the profile into engine inputs or field values goes through it, so the stored profile is never rewritten by reading it.
- **Field schema.** Each field is a `FieldSpec` keyed by its profile path (`lib/fields/types.ts`), grouped into topic screens by a `FormSpec`. One spec drives the calculator's sections (`components/fields/`) and validation (`lib/fields/runtime.ts`).
- **Bindings.** `lib/calculators/<id>/bindings.ts` maps profile paths to the engine's inputs; `lib/calculators/runtime.ts` builds engine inputs and validation errors from the profile in one pure pass.
- **Run stores.** `createCalculatorStore` (`lib/store/createCalculatorStore.ts`) makes one store per calculator from its `CalculatorDefinition`. It validates, skips a run whose inputs match the last results, debounces, runs, and keeps the newest run. On invalid inputs the last results stay on screen marked stale. `pending` is true from a submit that will run until that run settles, so a page can say it is updating while the last results stay on screen. It persists nothing. The retirement and leverage simulations run off the main thread through `lib/workers/createWorkerRunner.ts`, falling back to in-thread where there is no worker.

`CalculatorPage` (`components/calculators/shared/CalculatorPage.tsx`) is the one calculator shell: it reads the registry entry (`lib/calculators/registry.ts`), renders the form's sections and the results inside `CalculatorLayout`, and submits each profile change to the run store.

- **Inputs placement.** `CalculatorLayout`, `CalculatorPage` and `ResponsiveGrid` take a developer prop `inputsPlacement` (`'beside'` by default: inputs and results in two columns from `lg`; `'above'`: from `lg` the input sections sit in one row above full-width results; at every width, phones included, they start collapsed to their summary line, in the server render and the first client render alike, so nothing folds after load). No live page passes `'above'` since the leverage comparison was rebuilt as a flow (only the /demo layout sample does); it is fixed in code per calculator, not a visitor setting.

## Accounts: one list of what the visitor owns

`portfolio.accounts` is the single record of the visitor's money. Every balance a calculator needs (the invested total, the IRA balances, the emergency fund when an account holds it) and the monthly investing total are computed from it and from the contribution answers; none of them is asked a second time.

### The model

- `AccountRow` (`lib/profile/accountTypes.ts`): `{ id, kind, name, balance, holdsEmergencyFund }`. `kind` is one of `401k`, `roth-401k`, `traditional-ira`, `roth-ira`, `hsa`, `brokerage`, `cash`; the labels live only in `ACCOUNT_KIND_LABELS` (`lib/constants/labels.ts`), and `ACCOUNT_KINDS` (`lib/profile/accounts.ts`) maps each kind to its label, its rebalancer tax treatment (`cash` has none and is never rebalanced) and the id a suggested row of that kind takes. `name` may be blank; the display name falls back to the kind label.
- `balance` is the typed value. It counts while the account's holdings are worth 0; once holdings are worth more, the holdings are the value and the typed balance is kept, not cleared ("Use one balance instead" removes the holdings and brings it back).
- `holdsEmergencyFund` is honored only on `brokerage`; normalization forces it false on any other kind.
- Holdings and securities (`portfolio.holdings`, `portfolio.securities`) are unchanged rows that point at an account id.
- `portfolio.newCash` (`NewCashRow { id, amount }`) is the rebalancer's calculator-only "New cash this month" override per account. No row means Auto.
- `investing.monthlyContribution` is nullable: `null` (the default) is Auto, a number is Custom. It is asked only on the retirement page (calculator-only screen 'monthly-investing').

### Derivations (`lib/profile/accounts.ts`, pure)

Every function takes a `Get` over a `withDerivedValues` profile, so an unanswered emergency fund reads as its typical value.

- **Rows in effect.** `accountsInEffect(get)` returns `{ rows, suggested }`. While `portfolio.accounts` is unanswered (the example list), an example row shows only while its condition holds: 401(k) rows while `workplace.has401k` is true, HSA while `hsa.eligible`, each IRA kind while its flag, brokerage while the taxable contribution is above 0, cash always. Once the list is answered, rows are exactly the stored rows, whatever the answers. `suggested` holds one empty row per kind whose seed answer is an answered Yes and that has no row yet; a suggested row is computed, never stored, and holds no money. A later No never removes a stored row.
- **Values.** `holdingsValue(id)` = sum of shares x price over the account's holdings; `accountValue(a)` = the holdings value when it is above 0, else the typed balance (at least 0).
- **Emergency fund.** `isEmergencyFundAccount(a)` is true for kind `cash` and for a ticked brokerage. `emergencyFundBalance(get)` is the sum of their values while any exists, else the stored `cash.emergencyFundBalance` (or its typical 3 x must-pay while unanswered).
- **Totals.** `investedBalance(get)` = the value of every row that does not hold the emergency fund (the retirement starting balance and the leverage Auto start). `iraBalances(get)` = the values of the `traditional-ira` rows and of the `roth-ira` rows (the paycheck allocator's current IRA balances).
- **Monthly investing.** `contributionParts(get)` gives monthly dollars for: own traditional and Roth 401(k) (the deferral capped at the age's 402(g) limit), the employer match (the engine's match formula), own and employer HSA (own capped at the coverage limit less the employer money), each IRA while its flag is true, and the taxable contribution. `monthlyInvestingAuto(get)` = round2 of their sum (1,540 for the default: 693.33 + 346.67 + 500). `monthlyInvesting(get)` = the Custom number, else Auto.
- **New cash.** `normalNewCash(id)` routes each part to the first row of its kind (401(k) money to the first `401k` row, else the first `roth-401k`; HSA money to the first `hsa`; each IRA to its kind; taxable to the first `brokerage`), emergency fund accounts excluded. A part with no matching row goes to nobody but still counts in the monthly total. `newCashFor(id)` = the `portfolio.newCash` override, else the normal amount.
- **Rebalancer.** `rebalanceCandidates` = rows that are not emergency fund accounts, not `cash`, and have holdings or a balance of 0. `rebalancedAccounts` = candidates with holdings or new cash above 0; only these, their holdings and the securities those reference are sent to the engine. `notRebalancedNote` names every other row and why ("Not rebalanced: 401(k) or similar (no holdings entered)." for the default).
- **Display.** `accountLines` and `accountsSummary` give one line per account ("Brokerage (taxable) $8,775 (3 holdings)"); the accounts field's collapsed summary reads `accountsSummary`.

### Writes (`lib/calculators/portfolio/accountWrites.ts`, pure)

Every account action returns `Write[]` that replace whole lists: set a balance, a kind or a name, tick the emergency fund, add, remove (cascading to the account's holdings, the securities only they used, and its new-cash row), "List holdings instead" and set new cash. The first write to the unanswered example list stores exactly the rows in effect (hidden example rows and their holdings are dropped), and a suggested row is stored on its first edit. The actions never write `provided`: the profile store marks the written lists answered.

The rebalancer page calls these actions and the holdings reducers (`lib/calculators/portfolio/reducers.ts`, applied through `portfolioWrites`):

- **The rebalancer page** (`app/(site)/tools/portfolio-rebalancing-calculator/`). Step 2's Edit turns every account in effect into fields in place (`HoldingsStep.tsx`): name, kind (the tax tag follows it; cash is not offered while the account holds something), the emergency fund tick on a brokerage, the balance while the account holds nothing, and per holding the ticker (`linkHoldingByTicker` / `linkHoldingToSecurity`), shares, price, class and remove. "+ Add holding" is `listHoldingsInstead`, so a derived row is stored before it is edited. Removing an account that still holds something takes a second tap. Step 1's "+ Add class" goes through `addClassWrites`, `addCustomClassWrites` and `removeClassWrites` in `targets.ts`, which switch a preset to Custom from its weights as a slider does; a class a rebalanced holding belongs to cannot be removed. Step 3's "Auto $X" is `setNewCash(get, id, null)`. Writes from deferred callbacks read the profile as it is when they run, not as of the last render.

### Emergency fund rule

- With no ticked brokerage and no cash account, nothing changes: the typed emergency fund (or its typical value) is the fund.
- While at least one account holds it, the sum of those accounts is the fund for the paycheck allocator. Those accounts are left out of the invested total, the new cash routing and the rebalancer (a security only they hold is not sent). The emergency fund balance input is hidden on the emergency fund screens, and a note names the accounts ("Held in your accounts: <name> $X."). The stored leaf is kept and counts again once no account holds the fund.
- To avoid typing the fund twice: ticking an empty brokerage, adding a cash account, or changing an empty row to cash copies the current emergency fund into its balance, but only when no account held the fund before. Unticking an account with no holdings whose balance still equals the stored fund sets its balance back to 0, so the same dollars never count in both the fund and the invested total.

### Older saved profiles

`migrateProfile` (`lib/profile/migrate.ts`) normalizes any stored payload against the v3 defaults and never throws. There is no conversion step for versions 1 and 2: those only ever existed on the staging site before version 3 reached production, so their typed invested and IRA balances are dropped rather than turned into account rows. The tests still build profiles from the old v1 and v2 fixtures through `test/factories/migrateV2.ts`, the conversion the app ran before.

## Display dollars: nominal inside, converted at the edge

Simulations and projections run entirely in **nominal (future) dollars** — inflation is a modeled input, not a post-hoc adjustment, and mixing deflated values into compounding math is a classic source of subtle errors.

The today's-dollars toggle (`DollarModeToggle` in `components/shared/`, one site-wide preference in `lib/store/preferencesStore.ts`) therefore converts **only at display time**, via `lib/utils/displayDollars.ts`:

- `toTodaysDollars(nominal, inflationRate, yearsFromNow)` divides by `(1 + i)^n`.
- `displayDollars(...)` applies the active mode; `'nominal'` is a pass-through.
- The retirement calculator deflates with the user's own `inflationRate` input. The paycheck allocator has no inflation input, so it uses a documented 3% assumption (`DISPLAY_INFLATION_ASSUMPTION`).

The boundary is one-way by design: display helpers must never feed values back into `lib/calculations/`. Chart series, summary cards, and tooltips convert at render; the underlying simulation results are unchanged when the toggle flips.

## Theming

- **Tokens, not palette classes.** All colors are defined in `app/globals.css` under Tailwind 4's `@theme`: the legacy sage scale (`--color-sage-50`–`--color-sage-900`, removed page by page as pages move to Marigold) plus semantic tokens (`--color-background`, `--color-muted-foreground`, `--color-ink`, `--color-highlight`, …) that resolve through CSS custom properties with light and dark values. Components use semantic classes (`bg-background`, `text-muted-foreground`, `border-border`, `bg-sage-600`); raw palette classes and hex literals are banned (the one exception is the share image, `app/opengraph-image.tsx`, which runs outside Tailwind and mirrors the Marigold ink and yellow). There is no `tailwind.config.js` — Tailwind 4 is configured through `@tailwindcss/postcss` and `@theme`.
- **Mode switching.** `contexts/ThemeContext.tsx` resolves the theme (localStorage override, else `prefers-color-scheme`) and sets `.light`/`.dark` on `<html>`. A custom `dark` variant in `globals.css` respects the *closest* theme-class ancestor, which lets the `/demo` gallery render light and dark columns side by side regardless of the page theme.
- **Charts.** Recharts needs concrete color strings, so `lib/chart-theme.ts` exposes `getChartTheme()`, which reads the live CSS custom properties (with an SSR fallback palette). Chart components read it through `useChartTheme()` (`components/ui/charts/`), which re-reads the palette when the theme changes; this is the one sanctioned bridge between the token system and canvas/SVG rendering. The palette carries the Marigold ink and yellow (`ink`, `highlight`, `highlightText`) for the flow pages' plain-SVG chart (`components/ui/charts/KeyPointChart.tsx`: one line or several in main, muted and dashed styles, numbered tags that step aside from other tags, dots and lines), which the retirement and leverage pages use and which loads no Recharts. The only Recharts chart left is the /demo gallery's sample (`app/(legacy)/demo/sections/DcaPathChart.tsx`, the old leverage page's chart).

- **Page chrome.** `components/site/SiteShell.tsx` (header, main, footer) is the new shell: the `(site)` layout and the root `app/not-found.tsx` (which renders under the root layout only) both use it. `app/(site)/error.tsx` is the error page; `app/(legacy)/error.tsx` re-exports it. `/tools` redirects to Home in `vercel.json`.

## Testing

Vitest 5 + jsdom (`vitest.config.ts`; `@/` aliases repo root). Suites:

- `test/lib/calculations/` — one file per calculation module, numeric assertions.
- `test/lib/utils/` - seeded RNG distribution checks, display-dollar conversion, tax-rate lookups.
- `test/lib/fields/`, `test/lib/calculators/`, `test/lib/profile/` - the field schema, each calculator's form and bindings, profile defaults, the account derivations and writes (`accounts`, `accountWrites`), and the persisted-payload migration and normalization (`migrate`; the v2 payloads are in `test/factories/profile-90ef4ed-v2.ts`).
- `test/lib/store/`, `test/lib/workers/` - the run store factory and each calculator's store, the profile and preference stores, and the worker runner.
- `test/lib/formulas/` — the formula registry behind the methodology page.
- `test/components/` — Testing Library component tests.
- `test/factories/test-data-factory.ts` — shared mock builders.

Coverage is instrumented across `lib/` (type-only modules excluded) with floors defined in `vitest.config.ts`: a global floor for everything covered, and a separate statements/branches floor for `lib/calculations/` (the layer where a wrong number is a bug rather than a styling issue), each set just under the measured coverage.
