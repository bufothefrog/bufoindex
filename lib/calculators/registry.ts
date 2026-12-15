/**
 * The calculator registry: the one place
 * calculator names, paths, descriptions and disclaimers live. The page
 * metadata, the sitemap, the site header, the home page and the 404 page read
 * from it.
 */

import type { Metadata } from 'next';
import { composeDisclaimer, DISCLAIMER } from '@/lib/constants/disclaimers';
import type { CalculatorId, CalculatorMeta } from './types';

/** Every calculator, in site order (the order of Home, the header menu and the sitemap). */
export const CALCULATOR_IDS: readonly CalculatorId[] = ['paycheck', 'portfolio', 'leverage', 'retirement'];

export const CALCULATORS: Readonly<Record<CalculatorId, CalculatorMeta>> = {
  paycheck: {
    id: 'paycheck',
    title: 'Paycheck Allocator Calculator',
    shortTitle: 'Paycheck Allocator',
    path: '/tools/paycheck-allocator',
    description:
      'Allocates your monthly paycheck across fixed costs, tax-advantaged accounts, and flexible spending, in priority order by after-tax return. Each step shows the math behind its placement.',
    metaDescription:
      'Allocate a monthly paycheck across fixed costs, tax-advantaged accounts, and flexible spending, with the arithmetic shown at each step.',
    disclaimer: [DISCLAIMER.base, DISCLAIMER.taxEstimates, DISCLAIMER.advice],
    liveResultsLabel: 'Paycheck allocation results',
    dollarDisplay: 'fixed',
  },
  portfolio: {
    id: 'portfolio',
    title: 'Portfolio Rebalancing Calculator',
    shortTitle: 'Portfolio Rebalancer',
    path: '/tools/portfolio-rebalancing-calculator',
    description:
      'Rebalance toward your asset-class targets using new deposits across one or more accounts, with whole or fractional shares and tax-aware placement advice.',
    metaDescription:
      'Compute the trades needed to bring a multi-account portfolio back to its target allocation, with custom asset classes and account-placement guidance.',
    disclaimer: [DISCLAIMER.base, DISCLAIMER.prices, DISCLAIMER.advice],
    liveResultsLabel: 'Rebalancing results',
    dollarDisplay: 'none',
  },
  leverage: {
    id: 'leverage',
    title: 'Leverage Comparison',
    shortTitle: 'Leverage Comparison',
    path: '/tools/leverage-comparison',
    description:
      'Monthly contributions into a plain index fund versus the same contributions into a daily-reset leveraged fund, across simulated markets, alongside the same yearly amount invested at the start of each year.',
    metaDescription:
      'Simulate monthly contributions into a plain index fund and a daily-reset leveraged fund on the same dates, with ending-balance percentiles, drawdowns, and the same yearly amount invested at the start of each year, side by side.',
    disclaimer: [DISCLAIMER.base, DISCLAIMER.simulated, DISCLAIMER.leveragedEtfs, DISCLAIMER.advice],
    liveResultsLabel: 'Leverage comparison results',
    dollarDisplay: 'fixed',
  },
  retirement: {
    id: 'retirement',
    title: 'Retirement Planning Calculator',
    shortTitle: 'Retirement Calculator',
    path: '/tools/retirement-calculator',
    description:
      'Monte Carlo retirement modeling with Social Security, healthcare costs, and side-by-side scenario comparison.',
    metaDescription:
      'Monte Carlo retirement modeling with Social Security, healthcare costs, and side-by-side scenario comparison.',
    disclaimer: [DISCLAIMER.base, DISCLAIMER.simulated, DISCLAIMER.advice],
    liveResultsLabel: 'Retirement projection results',
    dollarDisplay: 'inflation-input',
  },
};

/** The site-wide note at the foot of the home page. */
export const SITE_DISCLAIMER = composeDisclaimer(DISCLAIMER.siteBase, DISCLAIMER.siteAssumptions, DISCLAIMER.advice);

/** The calculator's footer disclaimer, composed from its fragments. */
export function calculatorDisclaimer(id: CalculatorId): string {
  return composeDisclaimer(...CALCULATORS[id].disclaimer);
}

/** The `metadata` export of the calculator's page, app/(site)/tools/<route>/page.tsx (the folder its `path` names). */
export function calculatorMetadata(id: CalculatorId): Metadata {
  const { shortTitle, metaDescription } = CALCULATORS[id];
  return { title: shortTitle, description: metaDescription };
}

/** The calculator's path. Never a query or a hash. */
export function calculatorHref(id: CalculatorId): string {
  return CALCULATORS[id].path;
}
