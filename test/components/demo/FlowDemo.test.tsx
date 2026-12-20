/**
 * The /demo Flow tab: the composed rebalancer flow shows static figures,
 * each step's "i" opens its math, and the VXUS x5 peek shows the rule;
 * the parts' newer props (line shapes, inputMax, a peek opening right) have
 * entries.
 */

import React from 'react';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import FlowSection from '@/app/(site)/demo/sections/FlowSection';
import { ResizeObserverStub } from '@/test/utils/resizeObserver';

beforeAll(() => {
  vi.stubGlobal('ResizeObserver', ResizeObserverStub);
});

afterAll(() => {
  vi.unstubAllGlobals();
});

describe('FlowSection', () => {
  it("composes the rebalancer flow with each step's math and the VXUS x5 peek", async () => {
    const user = userEvent.setup();
    render(<FlowSection idPrefix="t" />);
    const flow = screen.getByRole('list', { name: 'Rebalancing steps' });
    expect(within(flow).getByRole('listitem', { name: 'Buy this' })).toHaveTextContent('VXUS x5');
    expect(within(flow).getByText('$8,775 + $500 = $9,275')).toBeInTheDocument();

    const peek = screen.getByRole('button', { name: 'Show the math for VXUS x5' });
    await user.click(peek);
    expect(screen.getByRole('dialog', { name: 'Show the math for VXUS x5' })).toHaveTextContent(
      'floor(min(500, 580) / 85) = 5'
    );

    expect(screen.queryByRole('switch', { name: 'Show math' })).not.toBeInTheDocument();
    for (const title of ['Shortfall by class', 'Buy this', 'After']) {
      expect(within(flow).getByRole('button', { name: `Show the math for ${title}` })).toBeInTheDocument();
    }
    await user.click(within(flow).getByRole('button', { name: 'Show the math for After' }));
    expect(screen.getByRole('dialog', { name: 'Show the math for After' }).textContent).not.toBe('');
  });

  it('shows the line shapes, a slider typed past its max and a peek that opens to the right', async () => {
    const user = userEvent.setup();
    render(<FlowSection idPrefix="t" />);
    await user.click(screen.getByRole('button', { name: 'Show the line shapes' }));
    expect(screen.getByRole('dialog', { name: 'Show the line shapes' })).toHaveTextContent('10 x $375 = $3,750 freed');
    expect(screen.getByRole('textbox', { name: 'Brokerage' })).toHaveValue('$1,000');
    expect(screen.getByRole('button', { name: 'Show the math for Sell VTI x10, opening right' })).toBeInTheDocument();
  });

  it("shows a result step and a primary button in Leverage's color", () => {
    render(<FlowSection idPrefix="t" />);
    const flow = screen.getByRole('list', { name: "A step in Leverage's color" });
    const scope = flow.closest('[data-calculator]');
    expect(scope).toHaveAttribute('data-calculator', 'leverage');
    expect(within(flow).getByRole('listitem', { name: 'Result' })).toHaveTextContent('202 of 500');
    expect(within(scope as HTMLElement).getByRole('button', { name: 'Run again' })).toBeInTheDocument();
  });
});

describe('FlowSection motion entries', () => {
  it('shows the rolling figure, the updating dots and the slide-in panel', async () => {
    const user = userEvent.setup();
    render(<FlowSection idPrefix="m" />);
    expect(screen.getByText('$1,027')).toBeInTheDocument();
    const status = screen.getAllByRole('status').find((node) => node.textContent === 'updating');
    expect(status).toBeDefined();
    await user.click(screen.getByRole('button', { name: 'Panel' }));
    expect(screen.getByText('Opened in place').closest('.panel-open')).not.toBeNull();
  });
});

describe('FlowSection AddChoices', () => {
  it('asks with the chips out, then folds them behind "+ Add account" after No more accounts', async () => {
    const user = userEvent.setup();
    render(<FlowSection idPrefix="a" />);
    const stage = within(screen.getByRole('list', { name: 'A stage that asks' }));
    await user.click(within(stage.getByRole('group', { name: 'Add account' })).getByRole('button', { name: 'Roth IRA' }));
    expect(stage.getByText('Roth IRA', { selector: 'span' })).toBeInTheDocument();
    await user.click(stage.getByRole('button', { name: 'No more accounts' }));
    expect(stage.queryByRole('group', { name: 'Add account' })).not.toBeInTheDocument();
    const link = stage.getByRole('button', { name: '+ Add account' });
    await user.click(link);
    expect(link).toHaveAttribute('aria-expanded', 'true');
    await user.click(within(stage.getByRole('group', { name: 'Add account' })).getByRole('button', { name: 'Debt' }));
    expect(stage.queryByRole('group', { name: 'Add account' })).not.toBeInTheDocument();
    expect(stage.queryByRole('button', { name: 'No more accounts' })).not.toBeInTheDocument();
  });
});

describe('FlowSection FlowAside', () => {
  it('a hairline card off the flow, closed until its title row opens it in place', async () => {
    const user = userEvent.setup();
    render(<FlowSection idPrefix="f" />);
    const card = screen.getByRole('region', { name: 'Assumptions' });
    expect(card.className).toContain('border-border');
    expect(card.className).not.toContain('shadow-hard');
    expect(card.closest('ol')).toBeNull();
    const toggle = within(card).getByRole('button', { name: 'Assumptions' });
    expect(toggle).toHaveAttribute('aria-expanded', 'false');
    expect(card).not.toHaveTextContent('Inflation');
    await user.click(toggle);
    expect(toggle).toHaveAttribute('aria-expanded', 'true');
    expect(within(card).getByText('Inflation').closest('.panel-open')).not.toBeNull();
    await user.click(toggle);
    expect(card).not.toHaveTextContent('Inflation');
  });
});
