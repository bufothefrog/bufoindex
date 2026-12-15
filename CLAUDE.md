# BufoIndex Developer Guide

BufoIndex is a personal-finance calculator suite: **Next.js 16 (App Router) + React 19 + TypeScript 6 + Tailwind CSS 4 + Vitest 5**, deployed to Vercel (no static-site generator, no GitHub Pages). Calculators live under `app/(site)/tools/` (URL `/tools/...`; all four have been rebuilt there; `/tools` itself redirects to Home in `vercel.json`), financial logic under `lib/calculations/`, each calculator's form and wiring under `lib/calculators/<id>/`, shared UI under `components/`.

Deeper references: `docs/architecture.md` (calculation layer, Monte Carlo, shared profile and run stores, theming), `docs/open-items.md` (likely defects, open questions with the defaults built, known limits). The finished rebuild plan (`docs/rebuild-plan.md`) was deleted; some code comments still cite its sections, and `git show 328b32e:docs/rebuild-plan.md` shows it.

## What this project is

Interactive calculators for people who want to pressure-test financial decisions with math. The tone is sober and quantitative; calculators show their work (the retirement calculator has a public methodology page at `/tools/retirement-calculator/methodology`). State is client-side only: one shared financial profile in localStorage feeds every calculator. There is no URL-hash sharing and no backend.

Current calculators, in site order (the header menu, the Home tiles):
- **Paycheck Allocator** (`app/(site)/tools/paycheck-allocator/`) - allocation of each paycheck across the match, debt, the emergency fund and tax-advantaged accounts, with bracket-aware tax math, laid out as a seven-step flow that prints the engine's own math (`result.trace` through `lib/calculators/paycheck/traceLines.ts`). Settings are chips that open one panel each; accounts and debts open in place in step 3 (`lib/calculators/paycheck/accountRows.ts`).
- **Portfolio Rebalancer** (`app/(site)/tools/portfolio-rebalancing-calculator/`) - multi-account rebalancing with placement advice, laid out as a seven-step flow that prints the engine's own math. Holdings, accounts and asset classes are edited in place on the page (step 2's Edit, step 1's "+ Add class").
- **Leverage Comparison** (`app/(site)/tools/leverage-comparison/`) - monthly contributions into a daily-reset leveraged fund against the same contributions into a plain index fund, over seeded paths (run in a web worker), laid out as a seven-step flow that prints the engine's own math (`result.trace` through `lib/calculators/leverage/traceLines.ts`); its chart is the shared `KeyPointChart` with three lines. Settings are chips (Assumptions in two groups, Today's dollars); the monthly amount, the years and the starting balance are Auto overrides; steps 6 (timing) and 7 (how it is computed) open in place (`lib/calculators/leverage/pageText.ts`).
- **Retirement Calculator** (`app/(site)/tools/retirement-calculator/`) - seeded Monte Carlo modeling (run in a web worker) with Social Security, healthcare, TDF glide path and alternative scenarios, laid out as an eight-step flow that prints the engine's own math (`result.trace` through `lib/calculators/retirement/traceLines.ts`); its two charts are plain SVG with numbered key points (`components/ui/charts/KeyPointChart.tsx`). Settings are chips that open one panel each; Saved, Social Security and healthcare open in place (`lib/calculators/retirement/pageText.ts`). The methodology page lives beside it (`methodology/`): every registered formula in a card by category, with its variables and Why, Example, Sources, Assumptions and Limitations chips; it prints math only, never a function name, file path or link to the code.

## Project layout

```
app/                     # App Router routes; layout.tsx holds only html/body, fonts, theme
                         #   init, ThemeProvider and the skip link; not-found.tsx brings the
                         #   new shell itself (components/site/SiteShell)
  (site)/                # Rebuilt pages in the new shell (layout.tsx: SiteShell)
    error.tsx            # The error page (the legacy one re-exports it)
    playlist-sync/       # Standalone page and its privacy page (noindex)
    page.tsx             # Home: "Run the numbers", then components/HomeResults: four question
                         #   tiles with the visitor's own answers (useHomeRuns submits the saved
                         #   profile to the four run stores; words from lib/calculators/home.ts)
                         #   and MoneyFlowDiagram with each box's value (a stacked list below lg)
    tools/portfolio-rebalancing-calculator/  # The rebalancer flow (components/: one file per step)
    tools/paycheck-allocator/  # The paycheck flow (components/: one file per step)
    tools/retirement-calculator/  # The retirement flow (components/: one file per step,
                         #   SavingsRateChart) and methodology/
    tools/leverage-comparison/  # The leverage flow (components/: one file per step,
                         #   CompareTable)
  (legacy)/              # Pages not yet rebuilt, in the old chrome (layout.tsx, LegacyShell.tsx);
                         #   each moves to (site)/ when it is rebuilt. URLs carry no group name.
    demo/                # PUBLIC component gallery (sections/ holds one file per tab, and
                         #   DcaPathChart, the gallery's one Recharts sample)
components/
  site/                  # The new shell: SiteShell (header, main, footer; used by the (site)
                         #   layout and not-found), siteNav (the menu labels), SiteHeader (logo,
                         #   calculator nav, aria-current),
                         #   SiteFooter (with ResetMyNumbers, on Home once answers are saved).
                         #   No theme toggle: the theme follows the system.
  ui/                    # Canonical primitives: button, card, input, slider, checkbox,
                         #   segmented-control, progress-bar, ThemeToggle, FieldMessages,
                         #   inputs/ (BaseInput, MoneyInput, PercentInput, NumberInput,
                         #   SliderField, TickerCombobox),
                         #   cards/ (BaseCard, InputCard, ResultCard; density.ts),
                         #   results/ (StatTile, StatGrid, KeyValueList, DataTable, Disclaimer),
                         #   charts/ (ChartFrame, ChartTooltipCard, useChartTheme, KeyPointChart),
                         #   layouts/ (CalculatorLayout, ResponsiveGrid)
  fields/                # FieldSpec renderers: FieldInput, FieldSection(s), FieldList,
                         #   ChoiceGroup (with OptionCard), NullableField, ScreenNotes,
                         #   SectionToggle;
                         #   FlowFields (chips, slider rows, select in the flow look)
  flow/                  # Marigold flow parts: Flow, FlowStep, FlowWire, SliderRow,
                         #   MoneySliderRow, MathPanel, ShowMathToggle, InfoPeek,
                         #   SettingChips, and parts.tsx (Chip, ChipLink, Pill, PillLink, CopyPill,
                         #   Row, AccountHeading, FIELD, TextButton, AddLink, Bar) (props only)
  calculators/shared/    # CalculatorPage (the one calculator shell), StatusAlert,
                         #   ExpandableListCard
  shared/                # UtilityBar, DollarModeToggle, LookupHint,
                         #   inputs/ (StateSelector, SelectInput)
  methodology/           # The methodology page: Methodology (sections and jump chips),
                         #   FormulaCard (server), FormulaChips (the one client part),
                         #   LatexRenderer; KaTeX rendered on the server (renderLatex.ts)
contexts/                # ThemeContext.tsx
lib/
  calculations/          # Pure financial logic (retirement.ts holds the Monte Carlo engine)
  calculators/           # registry.ts (site order: paycheck, portfolio, leverage, retirement),
                         #   runtime.ts, types.ts, home.ts (Home's tile and diagram words),
                         #   <id>/{form,fields,bindings,definition,headline}.ts per calculator;
                         #   retirement/ adds claiming.ts, income.ts, socialSecurity.ts,
                         #   traceLines.ts, pageText.ts; leverage/ adds narrative.ts,
                         #   traceLines.ts, pageText.ts
  fields/                # Field schema: types, paths, runtime (validation), binding, shared
  profile/               # The shared profile: types, defaults, derived (typical values of
                         #   unanswered leaves), migrate, accounts, accountTypes
  store/                 # profileStore, preferencesStore, createCalculatorStore + one run
                         #   store per calculator
  workers/               # createWorkerRunner, exposeCalculation, retirementWorker,
                         #   leverageWorker
  constants/             # Sourced constants: irs-2026.ts, states-2026.ts, retirement.ts, ...
  utils/                 # index.ts (cn, clamp, formatNumberWithCommas, tax-rate helpers),
                         #   random.ts (seeded LCG + Box-Muller), displayDollars.ts,
                         #   stepStatusUtils.ts (paycheck step status)
  format.ts, chart-theme.ts, chart-scale.ts, design-system/ (tone, stat, types),
                         #   formulas/, types/, demo/ (the /demo chart fixture)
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

The `/demo` page is the public visual catalog of every reusable component. Skim it before building new UI.

Component hierarchy - use the highest level that fits, with `components/ui/` as the canonical base layer:

1. **Primitives** - `@/components/ui/*` (see layout tree above for the inventory).
2. **Fields** - `@/components/fields`: any profile field renders from its FieldSpec through `FieldInput` / `FieldSections`; don't hand-build a form input a spec can describe.
3. **Specialized inputs** - `@/components/shared/inputs/*`.
4. **Results** - `@/components/ui/results` (tones from `@/lib/design-system/tone`), `StatusAlert`, `ExpandableListCard`; `DENSE_CARD_CLASSES` from `@/components/ui/cards/density` for result cards.
5. **Flow** - `@/components/flow` for a calculator laid out as numbered steps: `Flow`, `FlowStep`, `FlowWire`, `SliderRow` and `MoneySliderRow`, `MathPanel` with `ShowMathToggle`, `InfoPeek`, `SettingChips`, and the small controls (`Chip`, `ChipLink`, `Pill`, `PillLink`, `CopyPill`, `Row`, `AccountHeading`, `TextButton`, `AddLink`, `Bar`). They take what to show as props and compute nothing.
6. **Charts** - the flow pages draw plain SVG with the shared `KeyPointChart` (`@/components/ui/charts`: one line or several, numbered key points, ticks from `lib/chart-scale.ts`); no page draws a Recharts chart any more, and the only one left is the /demo sample (`app/(legacy)/demo/sections/DcaPathChart.tsx`, wrapped in `ChartFrame`); charts MUST take colors from `useChartTheme()` (`@/components/ui/charts`), which wraps `getChartTheme()` from `@/lib/chart-theme`, so they adapt to light/dark mode.
7. **Interactive** - `SegmentedControl`, `ThemeToggle`, `DollarModeToggle`, `ShowMathToggle`.
8. **Layouts** - `CalculatorPage` (`@/components/calculators/shared/CalculatorPage`) for a calculator page, built on `@/components/ui/layouts/CalculatorLayout`.

### Marigold

The visual identity is Marigold: white page, ink (`foreground`) text, 2px ink borders (`border-ink`), 10px radius, `text-muted-foreground` (#6B6B6B) and `border-border` hairlines (#E5E5E5), `text-warning` (#C2410C). `bg-highlight text-highlight-foreground` is the marigold yellow, the same in both themes: the result step, the wire labels and the step badge. `shadow-hard` (`4px 4px 0` in ink) is reserved for flow steps, the primary button (yellow fill, ink text, 2px ink border) and the home question tiles and diagram; other cards do not get it. Fonts: Instrument Sans for words, IBM Plex Mono (`font-mono`) for every number and formula, loaded by `next/font` in `app/layout.tsx`. The type scale (`text-badge`, `text-chip`, `text-math`, `text-row`, `text-body`, `text-step`, `text-tile`, `text-figure`, `text-trade`, `text-result`, `text-title`, `text-answer`, `text-display`) is documented in `app/globals.css`; `cn` knows it. Calculator pages move to `components/flow/` one PR at a time.

### Theming - non-negotiable

Use semantic Tailwind classes; never hardcode colors.

```tsx
// Correct
"bg-primary text-primary-foreground"
"text-muted-foreground"
"border-border bg-background"
"bg-highlight text-highlight-foreground border-2 border-ink"

// Wrong - these break dark mode
"bg-blue-500 text-white"
"text-gray-600"
```

The fixed `sage-*` scale is legacy from the previous identity: don't use it in new code; it is removed page by page as each page is rebuilt.

Tailwind 4 is configured via `@tailwindcss/postcss`; theme tokens live in `app/globals.css` (`@theme`) - there is no `tailwind.config.js`.

### Before adding a component

1. Check `/demo` and search `components/` - does it already exist? Compose, don't fork.
2. Confirm light + dark theme support and mobile layout (390px and 360px, no sideways scroll).
3. Add reusable components to the matching `/demo` section (`app/(legacy)/demo/sections/`) so they stay discoverable.

Forbidden: hardcoded color literals (`#fff`, `bg-blue-500`, `text-gray-600`), charts without `useChartTheme()`, custom CSS where a Tailwind utility exists, duplicate components.

## Conventions

- TypeScript strict; no `any` unless justified inline.
- **Pure functions in `lib/calculations/`** - no React, DOM, or storage imports. Each module has a matching `test/lib/calculations/*.test.ts` asserting real numeric values, hand-computed where practical.
- **One shared profile.** Every input lives in the `FinancialProfile` (`lib/profile/types.ts`), persisted by `lib/store/profileStore.ts` (localStorage key `bufo-profile`). Calculator edits write through to it. The site-wide preferences are the dollar display mode and the Show math switch (`lib/store/preferencesStore.ts`).
- **Field schema.** A field is a `FieldSpec` keyed by its profile path and grouped into topic screens by a `FormSpec` (`lib/fields/types.ts`). The same spec drives the calculator sections and validation.
- **A calculator is five files** in `lib/calculators/<id>/`: `form.ts` (its FormSpec), `fields.ts` (its own FieldSpecs), `bindings.ts` (profile to engine inputs), `definition.ts` (the `CalculatorDefinition`: form, bindings, engine checks, calculate) and `headline.ts` (its headline figures, labelled and formatted once). A few carry extra modules (`reducers.ts`, `accountWrites.ts` and `traceLines.ts` in portfolio; `traceLines.ts`, `accountRows.ts`, `pageText.ts` and `payrollSetup.ts` in paycheck; `claiming.ts`, `income.ts`, `socialSecurity.ts`, `traceLines.ts` and `pageText.ts` in retirement; `narrative.ts`, `traceLines.ts` and `pageText.ts` in leverage). Names, paths and disclaimers live only in `lib/calculators/registry.ts`.
- **Run stores.** Each calculator has a run store made by `createCalculatorStore` (`lib/store/createCalculatorStore.ts`): it validates, memoizes, debounces and runs, holds results only and persists nothing. Slow engines pass a runner from `lib/workers/createWorkerRunner.ts`.
- **No URL-hash sharing.** Links into a calculator are its bare path (`calculatorHref` in `lib/calculators/registry.ts`); a calculator page drops any query or hash on arrival and reads only the shared profile; old share links are not supported.
- **Sourced constants:** tax brackets, contribution limits, and rates live in `lib/constants/` with citation comments (see `irs-2026.ts`, `states-2026.ts`). Update only the constants file when a new tax year lands.
- **Pages print the trace, they do not recompute.** An engine that returns a trace (the rebalancer's `result.trace`, `RebalanceTrace` in `lib/calculations/portfolioRebalancing.ts`; the paycheck allocator's, `PaycheckTrace` in `lib/calculations/paycheckTrace.ts`; the retirement calculator's, `RetirementTrace` in `lib/calculations/retirementTrace.ts`; the leverage comparison's, `LeverageTrace` in `lib/calculations/leverageTrace.ts`) is the only source of the figures and math lines a page shows; a pure formatter (`lib/calculators/portfolio/traceLines.ts`, `lib/calculators/paycheck/traceLines.ts`, `lib/calculators/retirement/traceLines.ts`, `lib/calculators/leverage/traceLines.ts`) rounds them for display through `lib/format.ts`.
- **Display-dollar boundary:** simulations run in nominal dollars; `lib/utils/displayDollars.ts` converts for display only and must never feed back into calculations. Display formatting goes through `lib/format.ts`.
- Components: typed props, named export of the props type, default export of the component.
- Shared mocks: `test/factories/test-data-factory.ts` - if you change a factory signature, update all callers.
- Path alias: `@/` maps to repo root (`tsconfig.json`, `vitest.config.ts`).
- **Neutral tone:** no calculator copy that asserts a single "right answer." Show the math; let the reader judge.
