/**
 * Sourced figures the Priorities calculator compares levers with. Update
 * only this file when a source publishes a newer number.
 */

/**
 * Average APR on credit card accounts assessed interest, commercial banks,
 * 2026 Q3 (revised): 22.36%. Federal Reserve G.19 Consumer Credit release,
 * https://www.federalreserve.gov/releases/g19/current/ (read 2026-12-20).
 */
export const CREDIT_CARD_APR = 0.2236;

/**
 * Yearly value of three portfolio chores, as a share of the balance, from
 * Vanguard, "Putting a value on your value: Quantifying Vanguard Advisor's
 * Alpha" (July 2022): low-cost funds 30 bps, rebalancing a 60/40 portfolio
 * yearly up to 14 bps, asset location 0 to 60 bps. Vanguard says the pieces
 * interact and should not be summed.
 */
export const LOW_COST_FUNDS_VALUE = 0.003;
export const REBALANCING_VALUE_MAX = 0.0014;
export const ASSET_LOCATION_VALUE_MAX = 0.006;

/**
 * Fidelity's savings rule of thumb, employer match included: 15% of pre-tax
 * pay a year from age 25, about 18% from 30 and 23% from 35, retiring at 67.
 * https://www.fidelity.com/viewpoints/retirement/how-much-money-should-i-save
 * (read 2026-12-17). Shown for comparison only; the answer comes from the
 * retirement engine.
 */
export const FIDELITY_SAVINGS_GUIDE: ReadonlyArray<{ fromAge: number; rate: number }> = [
  { fromAge: 25, rate: 0.15 },
  { fromAge: 30, rate: 0.18 },
  { fromAge: 35, rate: 0.23 },
];

/**
 * The share of simulated runs that must still have money at the plan-to age
 * for saving to count as on track. Our default, not a published standard;
 * the visitor can change it.
 */
export const DEFAULT_ON_TRACK_AT = 0.8;
export const ON_TRACK_CHOICES: readonly number[] = [0.7, 0.8, 0.9];

/** The highest total savings rate the search tries before calling the goal out of reach. */
export const MAX_SEARCH_RATE = 0.6;
/** The step of that search, as a share of pay. */
export const SEARCH_STEP = 0.005;
