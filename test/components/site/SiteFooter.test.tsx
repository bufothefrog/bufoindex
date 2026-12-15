import React from 'react';
import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import SiteFooter from '@/components/site/SiteFooter';

describe('SiteFooter', () => {
  it('says it is not advice and links to no code', () => {
    render(<SiteFooter />);
    expect(screen.getByRole('contentinfo')).toHaveTextContent('Not tax or investment advice.');
    expect(screen.queryByRole('link')).not.toBeInTheDocument();
    // Away from Home there is no reset control.
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });
});
