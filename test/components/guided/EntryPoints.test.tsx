import React from 'react';
import { beforeEach, describe, expect, it } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import sitemap from '@/app/sitemap';
import { metadata as demoMetadata } from '@/app/(legacy)/demo/page';
import { EmptyOverview } from '@/components/dashboard/EmptyOverview';
import { ProfileCompletenessCard } from '@/components/dashboard/ProfileCompletenessCard';
import { ContinueProfileCard } from '@/components/guided/ContinueProfileCard';
import { profileCompleteness } from '@/lib/calculators/forms';
import { CORE_PATHS } from '@/lib/constants/intake';
import { intakePaths } from '@/test/utils/intake';
import { PROFILE_LEAF_PATHS, PROFILE_LIST_PATHS, getDefaultFinancialProfile } from '@/lib/profile/defaults';
import { useProfileStore } from '@/lib/store/profileStore';

// The ways in that remain on the legacy pages: returning visitors go to the
// /start/choose chooser, and the empty overview links straight to each
// calculator. The home page has its own test in test/components/site/.

beforeEach(() => {
  localStorage.clear();
  sessionStorage.clear();
  useProfileStore.getState().reset();
  useProfileStore.setState({ hasHydrated: true });
});

describe('ContinueProfileCard', () => {
  it('renders nothing before hydration or without saved answers', () => {
    useProfileStore.setState({ hasHydrated: false });
    useProfileStore.getState().setFields({}, [...CORE_PATHS]);
    const first = render(<ContinueProfileCard />);
    expect(first.container).toBeEmptyDOMElement();
    first.unmount();

    useProfileStore.getState().reset();
    useProfileStore.setState({ hasHydrated: true });
    const second = render(<ContinueProfileCard />);
    expect(second.container).toBeEmptyDOMElement();
  });

  it('leads to the chooser with the core summary and how much is saved', () => {
    useProfileStore.getState().setFields({}, [...CORE_PATHS]);
    render(<ContinueProfileCard />);

    const link = screen.getByRole('link', { name: /Continue with my profile/ });
    expect(link).toHaveAttribute('href', '/start/choose');
    // Default core values, all marked as answered.
    expect(link).toHaveTextContent(
      '25, CA, single, $4,000 gross every 2 weeks, $2,550 take-home, $3,000 a month in must-pay costs. 3 of 13 topics answered, saved in this browser.'
    );
  });

  it('drops the summary when no summarized answer is saved', () => {
    useProfileStore.getState().setFields({}, ['cash.emergencyFundApy']);
    render(<ContinueProfileCard />);
    const link = screen.getByRole('link', { name: /Continue with my profile/ });
    // One answer on the three-question emergency fund screen completes no topic (O14).
    expect(link).toHaveTextContent('0 of 13 topics answered, saved in this browser.');
    expect(link).not.toHaveTextContent('must-pay');
  });
});

describe('EmptyOverview', () => {
  it('starts with the basics, then links each calculator directly', () => {
    render(<EmptyOverview />);
    expect(screen.getByRole('link', { name: /Start with the basics/ })).toHaveAttribute('href', '/start');
    expect(screen.getByText('Or open a calculator directly')).toBeInTheDocument();
    const list = screen.getByRole('list', { name: 'Or open a calculator directly' });
    expect(within(list).getAllByRole('link').map((link) => link.getAttribute('href'))).toEqual([
      '/tools/paycheck-allocator',
      '/tools/retirement-calculator',
      '/tools/portfolio-rebalancing-calculator',
      '/tools/leverage-comparison',
    ]);
    expect(within(list).getByRole('link', { name: /^Paycheck Allocator/ })).toHaveAttribute('href', '/tools/paycheck-allocator');
    expect(within(list).getByRole('link', { name: /^Retirement Calculator/ })).toHaveAttribute(
      'href',
      '/tools/retirement-calculator'
    );
    expect(within(list).getByRole('link', { name: /^Portfolio Rebalancer/ })).toHaveAttribute(
      'href',
      '/tools/portfolio-rebalancing-calculator'
    );
    expect(within(list).getByRole('link', { name: /^Leverage Comparison/ })).toHaveAttribute(
      'href',
      '/tools/leverage-comparison'
    );
    expect(screen.queryByText('Or answer the basics, then go straight to one calculator')).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /Then a paycheck/ })).not.toBeInTheDocument();
  });
});

describe('ProfileCompletenessCard (overview)', () => {
  const withProvided = (provided: string[]) => ({ ...getDefaultFinancialProfile(), provided });

  it('fills in the rest through /start/profile while profile questions remain', () => {
    render(<ProfileCompletenessCard profile={withProvided([...CORE_PATHS])} />);
    expect(screen.getByRole('link', { name: /Fill in the rest/ })).toHaveAttribute('href', '/start/profile');
    expect(screen.queryByRole('link', { name: /Edit the basics/ })).not.toBeInTheDocument();
  });

  it('edits the basics once no profile question is left, instead of bouncing back to the overview', () => {
    // Counted by topic screen (O14): every topic the profile intake asks is
    // answered. The never-asked emergency-fund target months are no topic,
    // and the v1 new cash (now the accounts' deposits) is no profile path, so
    // neither is listed.
    const { unmount } = render(<ProfileCompletenessCard profile={withProvided(intakePaths('profile'))} />);
    const { total } = profileCompleteness(withProvided([]));
    expect(screen.getByText(`${total} of ${total}`)).toBeInTheDocument();
    expect(screen.getByText('Every topic has an answer from you.')).toBeInTheDocument();
    expect(screen.queryByText(/Emergency fund target/)).not.toBeInTheDocument();
    expect(screen.queryByText('New cash to invest this month')).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Edit the basics/ })).toHaveAttribute('href', '/start');
    expect(screen.queryByRole('link', { name: /Fill in the rest/ })).not.toBeInTheDocument();
    unmount();

    render(<ProfileCompletenessCard profile={withProvided([...PROFILE_LEAF_PATHS, ...PROFILE_LIST_PATHS])} />);
    expect(screen.getByText('Every topic has an answer from you.')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Edit the basics/ })).toHaveAttribute('href', '/start');
  });
});

describe('sitemap', () => {
  it('lists the landing page and the calculators but not the noindex guided-flow steps', () => {
    const urls = sitemap().map((entry) => entry.url);
    expect(urls).toContain('https://bufoindex.com');
    expect(urls).toContain('https://bufoindex.com/tools/leverage-comparison');
    expect(urls.filter((url) => url.includes('/start'))).toEqual([]);
    expect(urls.filter((url) => url.includes('/overview'))).toEqual([]);
    expect(urls.filter((url) => url.includes('/demo'))).toEqual([]);
  });

  it('keeps the /demo component gallery out of search results', () => {
    expect(demoMetadata.robots).toEqual({ index: false, follow: false });
  });
});
