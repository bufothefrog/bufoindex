/**
 * cn knows the custom type scale and the hard shadow from app/globals.css,
 * so a size and a color both survive and two sizes still merge.
 */

import { describe, it, expect } from 'vitest';
import { cn } from '@/lib/utils';

describe('cn', () => {
  it('keeps a custom text size beside a text color', () => {
    expect(cn('text-chip', 'text-highlight-foreground')).toBe('text-chip text-highlight-foreground');
    expect(cn('text-badge font-semibold', 'text-highlight')).toBe('text-badge font-semibold text-highlight');
    expect(cn('text-display', 'text-foreground')).toBe('text-display text-foreground');
    expect(cn('text-trade', 'text-highlight-foreground')).toBe('text-trade text-highlight-foreground');
    expect(cn('text-answer', 'text-highlight-foreground')).toBe('text-answer text-highlight-foreground');
  });

  it('merges two text sizes and two shadows', () => {
    expect(cn('text-sm', 'text-math')).toBe('text-math');
    expect(cn('text-result-sm', 'text-result')).toBe('text-result');
    expect(cn('text-tile', 'text-display')).toBe('text-display');
    expect(cn('text-trade-sm', 'text-trade')).toBe('text-trade');
    expect(cn('text-answer-sm', 'text-answer')).toBe('text-answer');
    expect(cn('text-display-sm', 'text-display')).toBe('text-display');
    expect(cn('shadow-md', 'shadow-hard')).toBe('shadow-hard');
  });
});
