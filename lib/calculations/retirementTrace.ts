/**
 * The retirement engine's trace: the numbers one run of
 * calculateRetirementAnalysis (retirement.ts) used, recorded where the engine
 * computes them, so a page can print the math without recomputing it. Raw
 * floats, no rounding, no text. Plain data that survives structured clone (it
 * crosses the worker boundary). Rates are decimals (0.04 = 4%).
 *
 * Dollar bases. "Today's dollars" are the visitor's inputs as entered.
 * "Nominal, year n" is a future-dollar figure dated n years from today (the
 * starting age is year 0); lib/utils/displayDollars.ts converts it with
 * `inflationRate` over n years.
 */

/** Where the after-tax monthly withdrawal's tax rate came from. */
export type RetirementTaxRateSource = 'entered' | 'brackets';

/** Gross yearly spending turned into an after-tax monthly amount (all today's dollars). */
export interface RetirementTraceAfterTax {
  /** The yearly spending taxed, today's dollars. */
  annual: number;
  /** The effective rate: the entered one, or the 2026 federal brackets on `annual` for the filing status. */
  taxRate: number;
  taxRateSource: RetirementTaxRateSource;
  /** annual / 12 x (1 - taxRate), today's dollars (scenario.monthlyWithdrawal). */
  monthly: number;
}

/** One seeded Monte Carlo batch. */
export interface RetirementTraceMonteCarlo {
  runs: number;
  /** Runs whose balance stayed above 0 through every spending year. */
  successes: number;
  /** successes / runs (scenario.successProbability); 0 when runs is 0. */
  successProbability: number;
  seed: number;
}

/** How the projected balance at retirement was built. */
export type RetirementTraceProjection =
  | {
      kind: 'custom';
      /** The fixed yearly return the savings years compound at. */
      accumulationReturn: number;
      months: number;
      /** startingBalance x (1 + accumulationReturn)^yearsSaving, nominal, year yearsSaving. */
      startingBalanceGrowth: number;
      /** The contributions' future value (monthly part at month end, yearly part at year start), nominal, year yearsSaving. */
      contributionGrowth: number;
      /** startingBalanceGrowth + contributionGrowth. */
      projectedBalance: number;
    }
  | {
      kind: 'tdf';
      /** Each savings year compounds at its glide-path return; the per-year returns are rows[].returnUsed. */
      projectedBalance: number;
      /** The glide-path return of the first and of the last savings year. */
      firstReturn: number;
      lastReturn: number;
    };

/** The three parts of one spending year's withdrawal, nominal, year (age - 1 - startingAge). */
export interface RetirementTraceWithdrawal {
  /** targetIncome x (1 + inflationRate)^n. */
  incomeNeed: number;
  /** baseCost x multiplier x (1 + healthcare inflation)^n x (1 + 2% per year of age past 65). */
  healthcare: number;
  /** The claiming-age adjusted benefit x (1 + inflationRate)^n, from the claiming age on; else 0. */
  socialSecurity: number;
  /** max(0, incomeNeed + healthcare - socialSecurity) (result.withdrawalsByAge[age]). */
  net: number;
}

/**
 * One age of the year-by-year projection (result.netWorthByAge). Row `age`
 * holds the balance at the END of the year that ends at that age; the first
 * row is the starting balance.
 */
export interface RetirementTraceRow {
  age: number;
  /** age - startingAge: the year `balance` is dated to. */
  yearsFromNow: number;
  phase: 'start' | 'saving' | 'spending';
  /** The yearly return applied in this year (null on the start row). */
  returnUsed: number | null;
  /** Saving rows: the dollars put in during the year (yearly part + 12 x monthly part), as entered. */
  contribution: number | null;
  /** Spending rows: the withdrawal taken after the year's growth. */
  withdrawal: RetirementTraceWithdrawal | null;
  /** End-of-year balance, nominal, year yearsFromNow; floored at 0 in spending years. */
  balance: number;
}

/** A Monte Carlo spending year: the mean and spread its random return was drawn from. */
export interface RetirementTraceReturnSpread {
  /** The age at the start of the year. */
  age: number;
  meanReturn: number;
  volatility: number;
}

/** Which kind of alternative a scenario is, by what the engine changed. */
export type RetirementScenarioKind =
  | 'plan'
  /** Retire up to five years earlier (exceeding). */
  | 'retire-earlier'
  /** Spend 25% more (exceeding, when retiring earlier is not possible). */
  | 'spend-more'
  /** Spend less: 80% (exceeding) or 90% (on track) of the target. */
  | 'spend-less'
  /** Save half as much, at least $500 a month (exceeding). */
  | 'save-less'
  /** Save $500 a month more and retire at the age that then covers the need (on track: earliest; falling: first from the plan age). */
  | 'save-more'
  /** Keep saving until the age that covers the need (falling). */
  | 'work-longer'
  /** Spend what 4% of the projected balance pays (falling). */
  | 'spend-affordable'
  /** Save enough more to meet the required balance at the plan age (falling). */
  | 'save-to-goal';

/** An input a scenario changes from the plan. */
export type RetirementScenarioChange = 'retirementAge' | 'monthlySavings' | 'targetIncome';

export interface RetirementTraceScenario {
  /** result.scenarios[i].id; the trace's scenarios are in the same order. */
  id: string;
  kind: RetirementScenarioKind;
  /** The inputs that differ from the plan's, in this order: retirementAge, monthlySavings, targetIncome. */
  changes: RetirementScenarioChange[];
  /** The inputs the scenario's Monte Carlo batch ran on (today's dollars). */
  retirementAge: number;
  monthlySavings: number;
  /** The yearly part of monthlySavings x 12 as splitSchedule clamped it (coast scales it with the total). */
  yearStartSavings: number;
  targetIncome: number;
  /** Nominal, year (requiredAtAge - startingAge). */
  requiredBalance: number;
  requiredAtAge: number;
  /**
   * Nominal, year (projectedAtAge - startingAge). For 'save-more' the engine
   * projects to the plan's retirement age even when the scenario retires at
   * another, so projectedAtAge can differ from requiredAtAge.
   */
  projectedBalance: number;
  projectedAtAge: number;
  afterTax: RetirementTraceAfterTax;
  yearsOfIncome: number;
  monteCarlo: RetirementTraceMonteCarlo;
  /** 'spend-affordable': 4% of the plan's projected balance, nominal, year yearsSaving. */
  affordableIncomeAtRetirement?: number;
  /** 'save-to-goal': the monthly savings the closed-form solve asked for, before rounding the extra. */
  minimumSavingsNeeded?: number;
}

/**
 * The plan rerun with a different monthly saving (the "save more or less"
 * choices): only the saving changes, so the need is the plan's.
 */
export interface RetirementTraceSaveMore {
  /** Dollars a month added to the plan's monthly saving (negative: less). */
  delta: number;
  /** monthlySavings + delta, today's dollars. */
  monthlySavings: number;
  /** The split splitSchedule made of it, as the plan's `schedule`. */
  schedule: { monthly: number; yearStart: number };
  /** How its balance at the retirement age was built (nominal, year yearsSaving). */
  projection: RetirementTraceProjection;
  projectedBalance: number;
  /** projectedBalance - the plan's requiredBalance (negative when short). */
  balanceGap: number;
  monteCarlo: RetirementTraceMonteCarlo;
}

export interface RetirementTraceSocialSecurityChoice {
  age: number;
  /** calculateSocialSecurityBenefit(1, age): the claiming-age adjustment. */
  factor: number;
  /** baseBenefit x factor, today's dollars. */
  yearlyBenefit: number;
}

export interface RetirementTraceSocialSecurity {
  /** False when the plan leaves Social Security out: no withdrawal is offset by it. */
  included: boolean;
  /** The benefit at the full retirement age, today's dollars. */
  baseBenefit: number;
  fullRetirementAge: number;
  claimingAge: number;
  /** calculateSocialSecurityBenefit(1, claimingAge). */
  factor: number;
  /** baseBenefit adjusted for the claiming age, today's dollars. */
  adjustedBenefit: number;
  /** The benefit at the earliest, full and latest claiming ages. */
  choices: RetirementTraceSocialSecurityChoice[];
}

export interface RetirementTraceHealthcare {
  /** 'own': the visitor's yearly figure; 'model': the default base cost. */
  source: 'own' | 'model';
  /** Yearly cost before the multiplier, today's dollars. */
  baseCost: number;
  multiplier: number;
  /** Healthcare inflation a year. */
  inflationRate: number;
  /** From this age the cost rises by `ageStep` per year of age. */
  ageStepFrom: number;
  ageStep: number;
}

export interface RetirementTraceKeyPoint {
  age: number;
  /** Nominal, year (age - startingAge). */
  balance: number;
}

export interface RetirementTraceKeyPoints {
  retirement: RetirementTraceKeyPoint;
  /** The claiming age, when Social Security is included and it falls after the retirement age and inside the plan; else null. */
  socialSecurityStartAge: number | null;
  end: RetirementTraceKeyPoint;
  /** The first age whose balance is 0, or null when the money lasts. */
  depletionAge: number | null;
}

export interface RetirementTrace {
  startingAge: number;
  retirementAge: number;
  lifeExpectancy: number;
  /** retirementAge - startingAge. */
  yearsSaving: number;
  /** lifeExpectancy - retirementAge. */
  yearsSpending: number;
  inflationRate: number;
  riskProfile: 'tdf' | 'custom';

  /** The plan's inputs as entered, today's dollars. */
  startingBalance: number;
  /** The total monthly-equivalent saving. */
  monthlySavings: number;
  /** The split splitSchedule made: dollars a month, and dollars a year at each year start. */
  schedule: { monthly: number; yearStart: number };
  currentIncome: number;
  /** The target income, today's dollars. */
  targetIncome: number;

  /** (1 + inflationRate)^yearsSaving. */
  inflationFactor: number;
  /** targetIncome x inflationFactor, nominal, year yearsSaving. */
  inflatedTargetIncome: number;
  /** The withdrawal rate the required balance capitalizes the income at. */
  withdrawalRate: number;
  /** inflatedTargetIncome / withdrawalRate, nominal, year yearsSaving. */
  requiredBalance: number;
  projection: RetirementTraceProjection;
  /** projection.projectedBalance, nominal, year yearsSaving. */
  projectedBalance: number;
  /** projectedBalance - requiredBalance, nominal, year yearsSaving (negative when short). */
  balanceGap: number;
  /** projectedBalance / requiredBalance: with the success rate, it picks the status. */
  balanceRatio: number;
  status: 'exceeding' | 'onTrack' | 'falling';

  /** result.initialWithdrawalRate = numerator / denominator (0 when the denominator is not positive). */
  initialWithdrawal: { numerator: number; denominator: number; rate: number };

  /** The plan's own Monte Carlo batch, with the return spread of each spending year. */
  monteCarlo: RetirementTraceMonteCarlo & { years: RetirementTraceReturnSpread[] };
  /** The plan's after-tax monthly withdrawal (today's dollars). */
  afterTax: RetirementTraceAfterTax;

  socialSecurity: RetirementTraceSocialSecurity;
  healthcare: RetirementTraceHealthcare;

  /** The shown scenarios, the plan first, in result.scenarios order. */
  scenarios: RetirementTraceScenario[];
  /** The plan at each step of SAVE_MORE_STEPS that keeps the saving at or above 0, in that order. */
  saveMore: RetirementTraceSaveMore[];
  /** Every age from startingAge to lifeExpectancy. */
  rows: RetirementTraceRow[];
  keyPoints: RetirementTraceKeyPoints;
}
