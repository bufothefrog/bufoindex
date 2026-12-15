/**
 * The home page's moving fill: Paycheck's tile is filled at rest; hovering or
 * keyboard-focusing a tile or a calculator's box in the diagram fills that
 * calculator's tile with its own color (the tile's data-calculator); a touch
 * leaves it as it is. The diagram's calculator boxes are always filled.
 */

import React from 'react';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import HomeResults from '@/app/(site)/components/HomeResults';
import { useLeverageStore } from '@/lib/store/leverageStore';
import { usePaycheckStore } from '@/lib/store/paycheckStore';
import { usePortfolioRebalancingStore } from '@/lib/store/portfolioRebalancingStore';
import { useRetirementStore } from '@/lib/store/retirementStore';
import { clearBrowserState, resetProfileStore } from '@/test/utils/stores';

const STORES = [usePaycheckStore, usePortfolioRebalancingStore, useLeverageStore, useRetirementStore] as const;

beforeEach(() => {
  clearBrowserState();
  resetProfileStore();
  STORES.forEach((store) => store.getState().reset());
});

afterEach(() => {
  cleanup();
});

function tiles(): HTMLElement[] {
  return Array.from(document.querySelectorAll<HTMLElement>('ul > li > a[data-calculator]'));
}

function tile(id: string): HTMLElement {
  const found = tiles().find((el) => el.dataset.calculator === id);
  if (!found) throw new Error(`no tile ${id}`);
  return found;
}

/** The diagram's boxes of one calculator: the wide drawing's and the stacked list's. */
function boxes(id: string): HTMLElement[] {
  return Array.from(screen.getByRole('figure').querySelectorAll<HTMLElement>(`[data-calculator="${id}"]`));
}

/** Which tiles are yellow, by calculator. */
function litTiles(): string[] {
  return tiles()
    .filter((el) => el.dataset.active === 'true')
    .map((el) => el.dataset.calculator ?? '');
}

/** Which calculators' boxes are yellow, once each. */
function litBoxes(): string[] {
  const lit = Array.from(screen.getByRole('figure').querySelectorAll<HTMLElement>('[data-active="true"]'));
  return [...new Set(lit.map((el) => el.dataset.calculator ?? ''))];
}

function hover(el: HTMLElement, pointerType = 'mouse') {
  fireEvent.pointerOver(el, { pointerType });
}

function leave(el: HTMLElement, pointerType = 'mouse') {
  fireEvent.pointerOut(el, { pointerType, relatedTarget: document.body });
}

describe('home: the fill follows hover and focus', () => {
  it('keeps Paycheck yellow at rest, and no box', () => {
    render(<HomeResults />);
    expect(litTiles()).toEqual(['paycheck']);
    expect(tile('paycheck')).toHaveClass('bg-highlight', 'text-highlight-foreground');
    expect(tile('leverage')).toHaveClass('bg-card');
    expect(litBoxes()).toEqual([]);
  });

  it('moves the yellow to a hovered tile and its box, and back when the pointer leaves', () => {
    render(<HomeResults />);
    hover(tile('leverage'));
    expect(litTiles()).toEqual(['leverage']);
    expect(tile('leverage')).toHaveClass('bg-highlight');
    expect(tile('paycheck')).toHaveClass('bg-card');
    expect(litBoxes()).toEqual(['leverage']);
    boxes('leverage').forEach((box) => expect(box).toHaveAttribute('data-active', 'true'));
    leave(tile('leverage'));
    expect(litTiles()).toEqual(['paycheck']);
    expect(litBoxes()).toEqual([]);
  });

  it("maps the Rebalance box to the portfolio tile, both ways", () => {
    render(<HomeResults />);
    const [wide, stacked] = boxes('portfolio');
    hover(wide);
    expect(litTiles()).toEqual(['portfolio']);
    expect(litBoxes()).toEqual(['portfolio']);
    leave(wide);
    hover(stacked);
    expect(stacked).toHaveClass('bg-highlight', 'text-highlight-foreground');
    expect(litTiles()).toEqual(['portfolio']);
    leave(stacked);
    expect(stacked).toHaveClass('bg-highlight');
    expect(litTiles()).toEqual(['paycheck']);
  });

  it('follows keyboard focus on a tile and on a box', () => {
    render(<HomeResults />);
    act(() => tile('retirement').focus());
    expect(litTiles()).toEqual(['retirement']);
    expect(litBoxes()).toEqual(['retirement']);
    act(() => boxes('paycheck')[0].focus());
    expect(litTiles()).toEqual(['paycheck']);
    expect(litBoxes()).toEqual(['paycheck']);
    act(() => boxes('paycheck')[0].blur());
    expect(litTiles()).toEqual(['paycheck']);
    expect(litBoxes()).toEqual([]);
  });

  it('a hover wins over keyboard focus while it lasts', () => {
    render(<HomeResults />);
    act(() => tile('retirement').focus());
    hover(tile('portfolio'));
    expect(litTiles()).toEqual(['portfolio']);
    leave(tile('portfolio'));
    expect(litTiles()).toEqual(['retirement']);
  });

  it('turns the resting tile white while the pointer is between tiles', () => {
    render(<HomeResults />);
    const list = tile('paycheck').closest('ul') as HTMLElement;
    hover(list);
    expect(litTiles()).toEqual([]);
    leave(list);
    expect(litTiles()).toEqual(['paycheck']);
  });

  it('leaves nothing lit after a tap', () => {
    render(<HomeResults />);
    hover(tile('leverage'), 'touch');
    expect(litTiles()).toEqual(['paycheck']);
    expect(litBoxes()).toEqual([]);
  });

  it("fills every calculator's box at rest with its own color, and not the Invest box", () => {
    render(<HomeResults />);
    const figure = screen.getByRole('figure');
    for (const id of ['paycheck', 'portfolio', 'leverage', 'retirement']) {
      const [wide, stacked] = boxes(id);
      expect(wide.querySelector('rect')).toHaveClass('fill-highlight');
      expect(wide.querySelector('g')).toHaveClass('fill-highlight-foreground');
      expect(stacked).toHaveClass('bg-highlight', 'text-highlight-foreground');
      expect(stacked).not.toHaveClass('bg-card');
    }
    const invest = figure.querySelector<SVGElement>('g[role="img"]');
    expect(invest).toHaveAttribute('aria-label', expect.stringMatching(/^Invest/));
    expect(invest?.querySelector('rect')).toHaveClass('fill-card');
    expect(invest?.querySelector('rect')).not.toHaveClass('fill-highlight');
    const investStacked = Array.from(figure.querySelectorAll('ol > li > div')).find((el) => el.textContent?.startsWith('Invest'));
    expect(investStacked).toHaveClass('bg-card');
    expect(investStacked).not.toHaveClass('bg-highlight');
  });

  it('gives every tile and box a stable calculator id and the Invest box none', () => {
    render(<HomeResults />);
    expect(tiles().map((el) => el.dataset.calculator)).toEqual(['paycheck', 'portfolio', 'leverage', 'retirement']);
    const ids = Array.from(screen.getByRole('figure').querySelectorAll<HTMLElement>('[data-calculator]')).map(
      (el) => el.dataset.calculator
    );
    expect(ids).toEqual(['paycheck', 'portfolio', 'leverage', 'retirement', 'paycheck', 'portfolio', 'leverage', 'retirement']);
  });
});
