/** The error page: the headline, the one sentence, and a Try again button that calls reset. */

import React from 'react';
import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import ErrorPage from '@/app/(site)/error';
import LegacyErrorPage from '@/app/(legacy)/error';

describe('error page', () => {
  it('shows the headline and the sentence', () => {
    render(<ErrorPage error={new Error('boom')} reset={() => {}} />);
    expect(screen.getByRole('heading', { level: 1, name: 'Something went wrong' })).toBeTruthy();
    expect(
      screen.getByText('Calculator inputs are kept in this browser, so retrying should not lose them.')
    ).toBeTruthy();
  });

  it('calls reset when Try again is pressed', () => {
    const reset = vi.fn();
    render(<ErrorPage error={new Error('boom')} reset={reset} />);
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(reset).toHaveBeenCalledTimes(1);
  });

  it('is the same page for the legacy routes', () => {
    expect(LegacyErrorPage).toBe(ErrorPage);
  });
});
