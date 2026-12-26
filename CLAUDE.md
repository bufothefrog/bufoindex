# BufoIndex Developer Guide

BufoIndex is a personal-finance calculator suite: **Next.js 16 (App Router) + React 19 + TypeScript 6 + Tailwind CSS 4 + Vitest 5**, deployed to Vercel (no static-site generator, no GitHub Pages). Calculators live under `app/(site)/tools/` (URL `/tools/...`; `/tools` itself redirects to Home in `vercel.json`), financial logic under `lib/calculations/`, each calculator's form and wiring under `lib/calculators/<id>/`, shared UI under `components/`.

Deeper references: `docs/architecture.md` (calculation layer, Monte Carlo, shared profile and run stores, theming), `docs/open-items.md` (likely defects, open questions with the defaults built, known limits). The finished rebuild plan (`docs/rebuild-plan.md`) was deleted; some code comments still cite its sections, and `git show 328b32e:docs/rebuild-plan.md` shows it.

## What this project is

Interactive calculators for people who want to pressure-test financial decisions with math. The tone is sober and quantitative; calculators show their work (the retirement calculator has a public methodology page at `/tools/retirement-calculator/methodology`). State is client-side only: one shared financial profile in localStorage feeds every calculator. There is no URL-hash sharing and no backend.

Current calculators, in site order (the header menu, the Home tiles):
- **Paycheck Allocator** (`app/(site)/tools/paycheck-allocator/`) - allocation of each paycheck across the match, debt, the emergency fund and tax-advantaged accounts, with bracket-aware tax math, laid out as a guided flow like the Retirement Calculator's that prints the engine's own math (`result.trace` through `lib/calculators/paycheck/traceLines.ts`): Your paycheck (pay frequency chips; before tax, take-home and age), Spending (Bills a month, and Fun a month as one two-thumb `RangeSliderRow` writing `spending.funMoneyMin` and `funMoneyMax`) and What you have (accounts and debts open in place, at most three sliders at once, the rest behind More; `lib/calculators/paycheck/accountRows.ts`), each revealed by the Next of the one above; then the answer (In order, and Each paycheck); then one what-if, In 10 years, opened by the "+ In 10 years" button. Below the flow, off it (`FlowAside`, closed until opened, once the answer stage is reached): Set it up at work (two ways as chips, Automatic transfers and Split direct deposit, each a line per account from `setupLines` in `lib/calculators/paycheck/payrollSetup.ts`; the 401(k) and HSA are left out because payroll takes them) and Assumptions (tax status, state, risk tolerance, goal, bracket in retirement and the dollars chip). What you have starts empty on a first pass (`useEmptyStart`, see the Retirement Calculator). There is no settings chip row. The bonus fields stay in the profile and the engine but are not on the page. Reveal state is `guide.paycheck` (`useGuide`).
- **Portfolio Rebalancer** (`app/(site)/tools/portfolio-rebalancing-calculator/`) - multi-account rebalancing with placement advice, laid out as a seven-step flow that prints the engine's own math. Holdings, accounts and asset classes are edited in place on the page (step 2's Edit, step 1's "+ Add class").
- **Leverage Comparison** (`app/(site)/tools/leverage-comparison/`) - monthly contributions into a daily-reset leveraged fund against the same contributions into a plain index fund, over seeded paths (run in a web worker), laid out as a seven-step flow that prints the engine's own math (`result.trace` through `lib/calculators/leverage/traceLines.ts`); its chart is the shared `KeyPointChart` with three lines. Settings are chips (Assumptions in two groups, Today's dollars); the monthly amount, the years and the starting balance are Auto overrides; steps 6 (timing) and 7 (how it is computed) open in place (`lib/calculators/leverage/pageText.ts`).
- **Retirement Calculator** (`app/(site)/tools/retirement-calculator/`) - seeded Monte Carlo modeling (run in a web worker) with Social Security, healthcare, TDF glide path and alternative scenarios, laid out as a guided flow that builds as the visitor answers and prints the engine's own math (`result.trace` through `lib/calculators/retirement/traceLines.ts`): Goal (retire at, age, spending), About you (pay, monthly saving, tax status) and What you have (the accounts), each revealed by the Next of the one above; then the answer (At 65, and Does it last); then three what-ifs opened one at a time by a "+ name" button under the last: Year by year (the chart with numbered key points, `components/ui/charts/KeyPointChart.tsx`, Plan to age as chips 85, 90, 95 and 100, and the All years table), Save more or less (a chip per rerun of the plan with -$1,000 to +$1,000 a month, each with its share of runs, from the engine's `trace.saveMore`), Social Security and healthcare (the answer leaves Social Security out until the visitor adds this what-if, which turns `retirementIncome.includeSocialSecurity` on; its "Include" chip turns it off and on again). Assumptions (with State, the dollars chip and the methodology link) sits below the flow, off it, as a `FlowAside`. What you have starts empty on a first pass: a visitor who has not passed it and never answered an account question on any page (`useEmptyStart` in `components/calculators/shared/`, `lib/calculators/emptyStart.ts`) has the example accounts, debts and emergency fund cleared from the shared profile on entering it (so Home and every calculator show the visitor's own numbers from then on; Retirement keeps the Each month figure already shown), and the stage asks per account: the add chips show at once (`AddChoices`), each pick adds an account at $0, and "No more accounts" folds them behind "+ Add account" and brings Next. Returning visitors keep their accounts. There is no settings chip row. How far a visitor got is kept per calculator (`guide` in `preferencesStore`, through `useGuide`); a visitor whose profile already holds answers and has no guide state sees everything. Paycheck follows the same pattern; the other calculators will too. The methodology page lives beside it (`methodology/`): every registered formula in a card by category, with its variables and Why, Example, Sources, Assumptions and Limitations chips; it prints math only, never a function name, file path or link to the code.

- **Priorities** (`app/(site)/tools/priorities/`, not in the registry; first in the header menu, the 404 list and the sitemap through `FRONT_DOOR` in `components/site/siteNav.ts`, and on Home as a full-width tile above the four, `app/(site)/components/PrioritiesTile.tsx`) - the front door: About you (age, pay, retire at), Your 401(k) (balance, dollars a month, and the match as a share of pay), IRA (balance, dollars a month), Taxable (balance, dollars a month) and Safety net, then In order (the employer match, debt above 7%, the emergency fund and retirement saving, in the paycheck allocator's order, each sized in dollars a month), Start here (the first open lever) and Can wait (low-cost funds, rebalancing and account placement, sized from Vanguard's published estimates). Engine `lib/calculations/priorities.ts` (the saving lever reruns the retirement engine to find the lowest rate that reaches the on-track share), run in a web worker (`lib/store/prioritiesRunner.ts`, debounced on the page). Every answer writes through to the shared profile (`lib/calculators/priorities/writes.ts`): a balance kept in the account or debt lists is written only when one row holds it (none adds one); with several rows the slider is locked and an Edit pill links to the page that lists them. Only the on-track share is the page's own. The Your 401(k) stage starts the empty first pass (`useEmptyStart`).

## Project layout

```
app/                     # App Router routes; layout.tsx holds only html/body, fonts, theme
                         #   init, ThemeProvider and the skip link; not-found.tsx brings the
                         #   new shell itself (components/site/SiteShell)
  (site)/                # Every page, in the site shell (layout.tsx: SiteShell); URLs carry
                         #   no group name
    error.tsx            # The error page
    playlist-sync/       # Standalone page and its privacy page (noindex)
    demo/                # PUBLIC component gallery (noindex; DemoClient, sections/ holds
                         #   one file per tab: Flow, Controls, Charts, Colors, Typography)
    page.tsx             # Home: "Run the numbers", then components/HomeResults: four question
                         #   tiles with the visitor's own answers (useHomeRuns submits the saved
                         #   profile to the four run stores; words from lib/calculators/home.ts)
                         #   and MoneyFlowDiagram with each box's value, its calculator boxes
                         #   linking to them (a stacked list below lg)
    tools/portfolio-rebalancing-calculator/  # The rebalancer flow (components/: one file per step)
    tools/paycheck-allocator/  # The paycheck guided flow (components/: one file per stage)
    tools/retirement-calculator/  # The retirement guided flow (components/: one file per
                         #   stage) and methodology/
    tools/leverage-comparison/  # The leverage flow (components/: one file per step,
                         #   CompareTable)
components/
  site/                  # The shell: SiteShell (header, main, footer; used by the (site)
                         #   layout and not-found), siteNav (the menu labels), SiteHeader (logo,
                         #   calculator nav, aria-current),
                         #   SiteFooter (with ResetMyNumbers, on Home once answers are saved).
                         #   No theme toggle: the theme follows the system.
  ui/                    # Canonical primitives: button, input, slider (Radix, under
                         #   SliderRow), FieldMessages, inputs/ (BaseInput, NumberInput,
                         #   TickerCombobox), charts/ (useChartTheme, KeyPointChart)
  fields/                # FlowFields: a FieldSpec as chips, a slider row or a select in the
                         #   flow look
  flow/                  # Marigold flow parts: Flow, FlowStep, FlowWire, FlowNext and
                         #   FlowAdd (a guided flow's Next and "+ name"), FlowAside (a
                         #   card off the flow, below it), AddChoices (add chips and "No
                         #   more accounts"), SliderRow, MoneySliderRow, RangeSliderRow
                         #   (two thumbs), InfoPeek (a step's math, through
                         #   FlowStep's `math`),
                         #   SettingChips, and parts.tsx (Chip, ChipLink, Pill, PillLink,
                         #   Row, AccountHeading, FIELD, TextButton, AddLink, Bar) (props only)
  calculators/shared/    # useCalculatorBootstrap (hydrate, strip query and hash, first run),
                         #   useCalculatorValues (profile, Get, write-through), useGuide
                         #   (a guided flow's reveal state; logic in lib/calculators/guide.ts)
                         #   and useEmptyStart (What you have's empty first pass)
  shared/                # useDollarDisplay, inputs/SelectInput
  methodology/           # The methodology page: Methodology (sections and jump chips),
                         #   FormulaCard (server), FormulaChips (the one client part),
                         #   LatexRenderer; KaTeX rendered on the server (renderLatex.ts)
contexts/                # ThemeContext.tsx
lib/
  calculations/          # Pure financial logic (retirement.ts holds the Monte Carlo engine)
  calculators/           # registry.ts (site order: paycheck, portfolio, leverage, retirement),
                         #   runtime.ts, types.ts, home.ts (Home's tile and diagram words),
                         #   guide.ts (a guided flow's reveal steps), emptyStart.ts (the
                         #   example accounts cleared on a first pass),
                         #   <id>/{form,fields,bindings,definition,traceLines}.ts per
                         #   calculator, plus the extras listed under Conventions
  fields/                # Field schema: types, paths, runtime (validation), binding, shared
  profile/               # The shared profile: types, defaults, derived (typical values of
                         #   unanswered leaves), migrate, accounts, accountTypes
  store/                 # profileStore, preferencesStore, createCalculatorStore + one run
                         #   store per calculator
  workers/               # createWorkerRunner, exposeCalculation, retirementWorker,
                         #   leverageWorker
  constants/             # Sourced constants: irs-2026.ts, states-2026.ts, retirement.ts, ...
  utils/                 # index.ts (cn, clamp, tax-rate helpers),
                         #   random.ts (seeded LCG + Box-Muller), displayDollars.ts,
                         #   stepStatusUtils.ts (paycheck step status; only tests use it)
  format.ts, chart-theme.ts, chart-scale.ts, design-system/ (types: input props;
                         #   stat and tone: the StatSpec the kept headline modules return),
                         #   formulas/, types/
test/
  lib/calculations/      # Unit tests per calculation module
  lib/                   # calculators, fields, profile, store, workers, ...
  components/            # Component tests (@testing-library/react)
  factories/             # test-data-factory.ts (shared mock builders)
  utils/, setup.ts
```

## Tooling

- **Dev server:** `npm run dev`; **Build:** `npm run build`; **Type check:** `npm run type-check`; **Lint:** `npm run lint`
- **Tests:** `npm run test` (watch) / `npm run test:run` (one-shot) / `npm run test:coverage` (instruments all of `lib/` and enforces the thresholds in `vitest.config.ts`)
- **Pre-commit (husky + lint-staged):** `eslint --fix` + `tsc --noEmit` on staged TS/TSX.
- **CI (`.github/workflows/test.yml`):** type-check, lint with `--max-warnings=0` (any warning fails the build), and the test suite with coverage (the run fails below the floors in `vitest.config.ts`), all on Node 26 only (the version Vercel builds with; `engines.node` is `26.x`, `.nvmrc` says `26`); separate Node 26 production-build and audit jobs run side by side with that job. The audit job blocks on `npm audit --audit-level=high --omit=dev` (production dependencies only) and also runs the full `npm audit --audit-level=high` as a non-blocking report.

There is no editorial-language grep gate, no orchestration shell script wrapping these commands, and no benchmark workflow in CI. Don't add one without discussion.

## Design System Rules

The `/demo` page (titled Components) is the public visual catalog of every reusable component, in the Marigold look itself: chip tabs, hairline blocks, no hard shadow. Its Colors tab lists every semantic token in `app/globals.css` with its light and dark values read from the CSS variables. Skim it before building new UI.

Component hierarchy - use the highest level that fits, with `components/ui/` as the canonical base layer:

1. **Primitives** - `@/components/ui/*` (see layout tree above for the inventory): `Button` (`buttonVariants` for a link drawn as a button), `Input`, `NumberInput`, `TickerCombobox`, `FieldMessages`.
2. **Flow** - `@/components/flow` for a calculator laid out as numbered steps: `Flow`, `FlowStep` (with `appear` and `focusOnMount` for a stage just revealed), `FlowWire`, `FlowNext` and `FlowAdd` (a guided flow's Next and "+ name"), `FlowAside` (a hairline card below the flow for settings and tools that are not steps: no badge, wire or hard shadow, closed until its title row opens it), `AddChoices` (a stage's add chips, asked at once with "No more accounts" or behind "+ label"), `SliderRow`, `MoneySliderRow` and `RangeSliderRow` (one slider, two named thumbs), `InfoPeek` (a step's math opens from the "i" beside its title, FlowStep's `math` prop; there is no Show math switch), `SettingChips`, and the small controls (`Chip`, `ChipLink`, `Pill`, `PillLink`, `Row`, `AccountHeading`, `TextButton`, `AddLink`, `Bar`). They take what to show as props and compute nothing.
3. **Fields** - `@/components/fields/FlowFields`: a profile field with a FieldSpec renders through it (choice chips, a toggle chip, a percent or money slider row, a select); don't hand-build an input a spec can describe.
4. **Specialized inputs** - `@/components/shared/inputs/SelectInput`.
5. **Charts** - plain SVG with the shared `KeyPointChart` (`@/components/ui/charts`: one line or several, numbered key points, ticks from `lib/chart-scale.ts`); there is no charting library. Charts MUST take colors from `useChartTheme()` (`@/components/ui/charts`), which wraps `getChartTheme()` from `@/lib/chart-theme`, so they adapt to light/dark mode.
6. **Page wiring** - a calculator page is a client component under `app/(site)/tools/<route>/components/` built from the flow parts, wired with `useCalculatorBootstrap` and `useCalculatorValues` (`@/components/calculators/shared/`) and, for today's dollars, `useDollarDisplay` (`@/components/shared/useDollarDisplay`). Every page sits in `SiteShell` through the `(site)` layout.

### Marigold

The visual identity is Marigold: white page, ink (`foreground`) text, 2px ink borders (`border-ink`), 10px radius, `text-muted-foreground` (#6B6B6B) and `border-border` hairlines (#E5E5E5), `text-warning` (#C2410C). `bg-highlight text-highlight-foreground` is the page's highlight, the same in both themes: the result step, the wire labels, the step badge, the primary button and the chart tags. There is one highlight per page, set by `data-calculator="<id>"` (a rule in `app/globals.css` points `--highlight` at `--calc-<id>`; `CalculatorScope` in `components/calculators/shared/` wraps each calculator page and the methodology page): Paycheck marigold yellow, Rebalance green, Leverage coral, Retirement lilac, all under the same ink text. The marigold yellow is the site's own: Home, the shell and every other page keep it. `shadow-hard` (`4px 4px 0` in ink) is reserved for flow steps, the primary button (highlight fill, ink text, 2px ink border) and the home question tiles and diagram; other cards do not get it. Fonts: Instrument Sans for words, IBM Plex Mono (`font-mono`) for every number and formula, loaded by `next/font` in `app/layout.tsx`. The type scale (`text-badge`, `text-chip`, `text-math`, `text-row`, `text-body`, `text-step`, `text-tile`, `text-figure`, `text-trade`, `text-result`, `text-title`, `text-answer`, `text-display`) is documented in `app/globals.css`; `cn` knows it. Every calculator page is built from `components/flow/`.

**Motion.** CSS first: keyframes and the timings live in `app/globals.css` (`--motion-press`, `--motion-color`, `--motion-burst`, `--motion-flow-cycle`), and every animation or transition is `motion-safe` only (the wires use `wire-run`), so under reduced motion nothing moves. Animate only transform, opacity, colors, `stroke-dashoffset` or `background-position`. Wire dots (FlowWire, the Home diagram) flow continuously at `--motion-flow-cycle`, through the `wire-run:` variant in `app/globals.css`; reduced motion stops them. There is no pause control, by the owner's choice (WCAG 2.2.2 is not met), so do not add one back without asking. What carries `shadow-hard` and is clickable gets `key-press` (sinks 4px into its shadow); the primary button also gets `ButtonDots` (a link drawn with `buttonVariants()` adds `<ButtonDots />` itself). On Home the four diagram boxes are always filled with their calculator's color; a tile fills with its own color while it or its box is hovered or focused, Paycheck at rest. Every fill is the highlight token resolved in a `data-calculator` scope, never a color class. Five smaller touches, all in `components/flow/` unless named: a result figure's changed characters roll up into place (`RollingText`, `--motion-roll`; the result steps and Home's tile answers; never on first render or after a blank; screen readers get the whole string); chips and pills shrink while pressed (`press-shrink`), text buttons dip (`press-dip`) and a slider thumb grows while held (`components/ui/slider.tsx`), all on `--motion-press`; a panel opened in place, or a stage a guided flow reveals, fades in and slides down (`panel-open`, `--motion-panel`); `KeyPointChart` draws its lines and then its key points in number order the first time it scrolls into view (`--motion-chart-draw`, `--motion-key-point-stagger`, `--motion-key-point`), and never again; and a run on its way shows `UpdatingDots`, three dots that pulse in turn (`--motion-updating`) with the word kept for screen readers. No animation library.

### Theming - non-negotiable

Use semantic Tailwind classes; never hardcode colors.

```tsx
// Correct
"bg-card text-card-foreground"
"text-muted-foreground"
"border-border bg-background"
"bg-highlight text-highlight-foreground border-2 border-ink"

// Wrong - these break dark mode
"bg-blue-500 text-white"
"text-gray-600"
```

There is one identity and one set of tokens (ink, highlight, the four `calc-*` calculator colors, border, muted and the semantic pairs in `app/globals.css`); components use `highlight` and let `data-calculator` choose the color; a new color is a new token there, never a palette class.

Tailwind 4 is configured via `@tailwindcss/postcss`; theme tokens live in `app/globals.css` (`@theme`) - there is no `tailwind.config.js`.

### Before adding a component

1. Check `/demo` and search `components/` - does it already exist? Compose, don't fork.
2. Confirm light + dark theme support and mobile layout (390px and 360px, no sideways scroll).
3. Add reusable components to the matching `/demo` section (`app/(site)/demo/sections/`) so they stay discoverable.

Forbidden: hardcoded color literals (`#fff`, `bg-blue-500`, `text-gray-600`) and palette scales, charts without `useChartTheme()`, custom CSS where a Tailwind utility exists, duplicate components.

## Conventions

- TypeScript strict; no `any` unless justified inline.
- **Pure functions in `lib/calculations/`** - no React, DOM, or storage imports. Each module has a matching `test/lib/calculations/*.test.ts` asserting real numeric values, hand-computed where practical.
- **One shared profile.** Every input lives in the `FinancialProfile` (`lib/profile/types.ts`), persisted by `lib/store/profileStore.ts` (localStorage key `bufo-profile`). Calculator edits write through to it. The site-wide preferences are the dollar display mode and each guided calculator's reveal state (`lib/store/preferencesStore.ts`).
- **Field schema.** A field is a `FieldSpec` keyed by its profile path and grouped into topic screens by a `FormSpec` (`lib/fields/types.ts`). The same spec drives validation (`lib/fields/runtime.ts`; a page validates screen by screen, so a field on no screen is not checked) and the flow inputs (`FlowFields`).
- **A calculator is five files** in `lib/calculators/<id>/`: `form.ts` (its FormSpec), `fields.ts` (its own FieldSpecs), `bindings.ts` (profile to engine inputs), `definition.ts` (the `CalculatorDefinition`: form, bindings, engine checks, calculate) and `traceLines.ts` (its trace formatted for the page). Each carries extra modules (`reducers.ts`, `accountWrites.ts`, `placement.ts` and `targets.ts` in portfolio; `accountRows.ts`, `pageText.ts` and `payrollSetup.ts` in paycheck; `claiming.ts`, `income.ts`, `socialSecurity.ts`, `pageText.ts` and `headline.ts` in retirement; `narrative.ts`, `pageText.ts` and `headline.ts` (`leverageDisplayDollars`) in leverage). No page shows the retirement and leverage headline figures (`retirementHeadline`, `leverageHeadline`); they stay because their tests pin seeded engine results. Names, paths and disclaimers live only in `lib/calculators/registry.ts`.
- **Run stores.** Each calculator has a run store made by `createCalculatorStore` (`lib/store/createCalculatorStore.ts`): it validates, memoizes, debounces and runs, holds results only and persists nothing. Slow engines pass a runner from `lib/workers/createWorkerRunner.ts`.
- **No URL-hash sharing.** Links into a calculator are its bare path (`calculatorHref` in `lib/calculators/registry.ts`); a calculator page drops any query or hash on arrival and reads only the shared profile; old share links are not supported.
- **Sourced constants:** tax brackets, contribution limits, and rates live in `lib/constants/` with citation comments (see `irs-2026.ts`, `states-2026.ts`). Update only the constants file when a new tax year lands.
- **Pages print the trace, they do not recompute.** An engine that returns a trace (the rebalancer's `result.trace`, `RebalanceTrace` in `lib/calculations/portfolioRebalancing.ts`; the paycheck allocator's, `PaycheckTrace` in `lib/calculations/paycheckTrace.ts`; the retirement calculator's, `RetirementTrace` in `lib/calculations/retirementTrace.ts`; the leverage comparison's, `LeverageTrace` in `lib/calculations/leverageTrace.ts`) is the only source of the figures and math lines a page shows; a pure formatter (`lib/calculators/portfolio/traceLines.ts`, `lib/calculators/paycheck/traceLines.ts`, `lib/calculators/retirement/traceLines.ts`, `lib/calculators/leverage/traceLines.ts`) rounds them for display through `lib/format.ts`.
- **Display-dollar boundary:** simulations run in nominal dollars; `lib/utils/displayDollars.ts` converts for display only and must never feed back into calculations. Display formatting goes through `lib/format.ts`.
- Components: typed props, named export of the props type, default export of the component.
- Shared mocks: `test/factories/test-data-factory.ts` - if you change a factory signature, update all callers.
- Path alias: `@/` maps to repo root (`tsconfig.json`, `vitest.config.ts`).
- **Opinionated about priorities, neutral about the math** (owner's call, 2026-12-20): copy may say which money lever matters most for the visitor and what can wait (the 80/20 stance), but only when that ranking comes from the visitor's own numbers or a cited source the page shows, and a judgment call (such as Priorities' on-track share of runs) is a setting the visitor can change. Every claim shows its math; no claim without it.
