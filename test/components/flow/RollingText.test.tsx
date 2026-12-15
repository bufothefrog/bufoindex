/**
 * RollingText: a changed result figure rolls in only its changed characters,
 * screen readers get the whole new string while it rolls (the moving copy is
 * hidden from them), and at rest, on the first render, after a blank and
 * under reduced motion it is plain text.
 */

import React from 'react';
import { act, render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { RollingText, ROLL_MS, rollParts } from '@/components/flow';

function stubMotion(allowed: boolean) {
  vi.spyOn(window, 'matchMedia').mockImplementation(
    (query: string) => ({ matches: allowed && query.includes('no-preference'), media: query }) as MediaQueryList
  );
}

beforeEach(() => vi.useFakeTimers());
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe('rollParts', () => {
  it('keeps the shared start and end and marks only the characters between', () => {
    expect(rollParts('save $1,027', 'save $1,047')).toEqual({ head: 'save $1,0', changed: ['4'], tail: '7' });
    expect(rollParts('202 of 500', '199 of 500')).toEqual({ head: '', changed: ['1', '9', '9'], tail: ' of 500' });
    expect(rollParts('99%', '100%')).toEqual({ head: '', changed: ['1', '0', '0'], tail: '%' });
    expect(rollParts('$987', '$1,987')).toEqual({ head: '$', changed: ['1', ','], tail: '987' });
  });

  it('marks nothing when the strings are equal and everything when they share nothing', () => {
    expect(rollParts('VXUS x5', 'VXUS x5')).toEqual({ head: 'VXUS x5', changed: [], tail: '' });
    expect(rollParts('abc', 'xyz')).toEqual({ head: '', changed: ['x', 'y', 'z'], tail: '' });
  });
});

describe('RollingText', () => {
  it('is plain text on the first render', () => {
    stubMotion(true);
    const { container } = render(<RollingText text="202 of 500" />);
    expect(container.innerHTML).toBe('202 of 500');
  });

  it('rolls only the changed characters, keeps the whole string for screen readers, then rests as plain text', () => {
    stubMotion(true);
    const { container, rerender } = render(<RollingText text="save $1,027" />);
    rerender(<RollingText text="save $1,047" />);
    const rolled = Array.from(container.querySelectorAll('[data-roll]'));
    expect(rolled.map((node) => node.textContent)).toEqual(['4']);
    expect(rolled[0]).toHaveClass('motion-safe:animate-roll-in', 'inline-block');
    expect(container.querySelector('.sr-only')).toHaveTextContent('save $1,047');
    const moving = container.querySelector('[aria-hidden="true"]');
    expect(moving?.textContent).toBe('save $1,047');
    act(() => vi.advanceTimersByTime(ROLL_MS + 50));
    expect(container.innerHTML).toBe('save $1,047');
  });

  it('does not roll a figure arriving after a blank, but rolls against the last figure shown', () => {
    stubMotion(true);
    const { container, rerender } = render(<RollingText text={' '} />);
    rerender(<RollingText text="1,000 of 1,000" />);
    expect(container.querySelector('[data-roll]')).toBeNull();
    rerender(<RollingText text={' '} />);
    rerender(<RollingText text="990 of 1,000" />);
    expect(Array.from(container.querySelectorAll('[data-roll]')).map((n) => n.textContent)).toEqual(['9', '9']);
  });

  it('stays plain text under reduced motion', () => {
    stubMotion(false);
    const { container, rerender } = render(<RollingText text="$500" />);
    rerender(<RollingText text="$600" />);
    expect(container.innerHTML).toBe('$600');
  });
});
