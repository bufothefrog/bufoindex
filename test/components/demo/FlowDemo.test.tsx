/**
 * The /demo Flow tab: the composed rebalancer flow shows static figures,
 * Show math opens its math panels, and the VXUS x5 peek shows the rule;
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
  it('composes the rebalancer flow with the Show math switch and the VXUS x5 peek', async () => {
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

    const toggles = screen.getAllByRole('switch', { name: 'Show math' });
    const flowToggle = toggles[toggles.length - 1];
    const panelsBefore = screen.getAllByTestId('math-panel').length;
    await user.click(flowToggle);
    expect(screen.getAllByTestId('math-panel')).toHaveLength(panelsBefore + 3);
    expect(screen.queryByRole('button', { name: 'Show the math for VXUS x5' })).not.toBeInTheDocument();
  });

  it('shows the line shapes, a slider typed past its max and a peek that opens to the right', () => {
    render(<FlowSection idPrefix="t" />);
    expect(screen.getAllByTestId('math-panel').some((panel) => panel.textContent?.includes('10 x $375 = $3,750 freed'))).toBe(true);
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
    expect(screen.getByRole('list', { name: 'Wires from the edited step' })).toBeInTheDocument();
  });
});
