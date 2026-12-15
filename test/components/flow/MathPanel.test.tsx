/**
 * MathPanel renders the lines it is given only while open; ShowMathToggle is
 * a controlled switch that shows and hides it.
 */

import React, { useState } from 'react';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, it, expect, vi } from 'vitest';
import { MathPanel, ShowMathToggle, type MathLine } from '@/components/flow';

const LINES: readonly MathLine[] = [
  'shares = floor(min(cash, shortfall) / price)',
  { expression: 'floor(min(500, 580) / 85)', result: '5' },
  { expression: 'US 60% x 9,275 = 5,565 - 7,500', result: '-1,935', tone: 'warning' },
];

describe('MathPanel', () => {
  it('prints heading lines with their spaces kept and room above all but the first', () => {
    render(<MathPanel open lines={[{ heading: '1  Roth IRA  sell VTI' }, 'a', { heading: '2  Brokerage  buy VXUS' }]} />);
    const rows = Array.from(screen.getByTestId('math-panel').children);
    expect(rows.map((r) => r.textContent)).toEqual(['1  Roth IRA  sell VTI', 'a', '2  Brokerage  buy VXUS']);
    expect(rows[0]).toHaveClass('font-semibold', 'whitespace-pre');
    expect(rows[0]).not.toHaveClass('mt-3');
    expect(rows[2]).toHaveClass('mt-3');
  });

  it('wraps a note and keeps equations on one line', () => {
    const sentence = 'a percentile between two balances is interpolated from the two nearest';
    render(<MathPanel open lines={['a = b', { note: sentence }, { expression: 'x', result: '1' }]} />);
    const rows = Array.from(screen.getByTestId('math-panel').children);
    expect(rows.map((r) => r.textContent)).toEqual(['a = b', sentence, 'x = 1']);
    expect(rows[1]).toHaveClass('break-words');
    expect(rows[1]).not.toHaveClass('whitespace-nowrap');
    expect(rows[0]).toHaveClass('whitespace-nowrap');
    expect(rows[2]).toHaveClass('whitespace-nowrap');
  });

  it('renders every line, a pair as "expression = result", while open', () => {
    render(<MathPanel open lines={LINES} id="panel" />);
    const panel = screen.getByTestId('math-panel');
    expect(panel).toHaveAttribute('id', 'panel');
    expect(panel).toHaveTextContent('shares = floor(min(cash, shortfall) / price)');
    expect(panel).toHaveTextContent('floor(min(500, 580) / 85) = 5');
    expect(screen.getByText('-1,935')).toHaveClass('text-warning');
  });

  it('renders a result without "=" when equals is false, and the text after it', () => {
    render(
      <MathPanel
        open
        lines={[
          { expression: 'US over', result: '$3,860', equals: false },
          { expression: '10 x $375', result: '$3,750', after: 'freed' },
        ]}
      />
    );
    const panel = screen.getByTestId('math-panel');
    expect(panel).toHaveTextContent('US over $3,860');
    expect(panel).not.toHaveTextContent('US over =');
    expect(panel).toHaveTextContent('10 x $375 = $3,750 freed');
    expect(screen.getByText('$3,750')).toHaveClass('font-semibold');
  });

  it('renders nothing while closed', () => {
    const { container } = render(<MathPanel open={false} lines={LINES} />);
    expect(container).toBeEmptyDOMElement();
  });
});

describe('ShowMathToggle', () => {
  it('is a switch named by its label that reports its state', async () => {
    const user = userEvent.setup();
    const onCheckedChange = vi.fn();
    const { rerender } = render(<ShowMathToggle checked={false} onCheckedChange={onCheckedChange} />);
    const toggle = screen.getByRole('switch', { name: 'Show math' });
    expect(toggle).toHaveAttribute('aria-checked', 'false');
    await user.click(toggle);
    expect(onCheckedChange).toHaveBeenCalledWith(true);
    rerender(<ShowMathToggle checked onCheckedChange={onCheckedChange} />);
    expect(toggle).toHaveAttribute('aria-checked', 'true');
    await user.click(toggle);
    expect(onCheckedChange).toHaveBeenLastCalledWith(false);
  });

  it('does nothing while disabled', async () => {
    const user = userEvent.setup();
    const onCheckedChange = vi.fn();
    render(<ShowMathToggle checked={false} onCheckedChange={onCheckedChange} disabled />);
    await user.click(screen.getByRole('switch', { name: 'Show math' }));
    expect(onCheckedChange).not.toHaveBeenCalled();
  });

  it('shows and hides a panel, by click and by keyboard', async () => {
    const user = userEvent.setup();
    function Harness() {
      const [open, setOpen] = useState(false);
      return (
        <>
          <ShowMathToggle checked={open} onCheckedChange={setOpen} aria-controls="m" />
          <MathPanel id="m" open={open} lines={LINES} />
        </>
      );
    }
    render(<Harness />);
    const toggle = screen.getByRole('switch', { name: 'Show math' });
    expect(toggle).toHaveAttribute('aria-controls', 'm');
    expect(screen.queryByTestId('math-panel')).not.toBeInTheDocument();
    await user.click(toggle);
    expect(screen.getByTestId('math-panel')).toBeInTheDocument();
    await user.keyboard(' ');
    expect(screen.queryByTestId('math-panel')).not.toBeInTheDocument();
  });
});
