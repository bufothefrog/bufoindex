/**
 * Disclaimer fragments. Each page composes its footer from the base, its own
 * fragments and the advice line, so the shared sentences are written once:
 *
 *   composeDisclaimer(DISCLAIMER.base, DISCLAIMER.simulated, DISCLAIMER.advice)
 */

export const DISCLAIMER = {
  /** Opens every calculator footer. */
  base: 'Educational tool only.',
  /** Simulation-based calculators (retirement, leverage). */
  simulated: 'Results are simulated outcomes under the assumptions you enter, not predictions.',
  /** Leverage comparison. */
  leveragedEtfs: 'Leveraged ETFs can lose most of their value in a severe decline.',
  /** Paycheck allocator. */
  taxEstimates:
    'Tax amounts are estimates from published 2026 federal and state tables applied to the inputs you enter.',
  /** Portfolio rebalancer. */
  prices: 'Assumes stated prices are current and executable.',
  /** Closes every calculator footer. */
  advice: 'Not tax or investment advice.',
  /** Home page: opens the site-wide note. */
  siteBase: 'Educational tools only.',
  /** Home page. */
  siteAssumptions: 'Results depend on the assumptions you enter and are not predictions.',
} as const;

export type DisclaimerFragment = (typeof DISCLAIMER)[keyof typeof DISCLAIMER];

/** Joins fragments into one footer sentence run, separated by single spaces. */
export function composeDisclaimer(...fragments: readonly DisclaimerFragment[]): string {
  return fragments.join(' ');
}
