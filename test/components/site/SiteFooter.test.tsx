import React from 'react';
import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import SiteFooter from '@/components/site/SiteFooter';

describe('SiteFooter', () => {
  it('says it is not advice, links to no code and has no motion control', () => {
    render(<SiteFooter />);
    expect(screen.getByRole('contentinfo')).toHaveTextContent('Not tax or investment advice.');
    expect(screen.queryByRole('link')).not.toBeInTheDocument();
    // Away from Home the footer has no control at all: no Pause motion.
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
    expect(screen.getByRole('contentinfo')).not.toHaveTextContent(/motion/i);
  });
});
