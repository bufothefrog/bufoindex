/**
 * Flow, FlowStep and FlowWire: an ordered list of steps; each step names
 * itself by its title, carries its variant, and the selected step is the
 * current one. A wire without a label is hidden from screen readers.
 */

import React from 'react';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, it, expect } from 'vitest';
import { Flow, FlowStep, FlowWire } from '@/components/flow';

describe('Flow', () => {
  it('renders an ordered list of named steps and wires', () => {
    render(
      <Flow aria-label="Rebalancing steps">
        <FlowStep number={1} title="Target mix">
          <p>sliders</p>
        </FlowStep>
        <FlowWire label="$8,775" />
        <FlowStep number={2} title="Holdings" right={<button type="button">Edit</button>} />
      </Flow>
    );
    const list = screen.getByRole('list', { name: 'Rebalancing steps' });
    expect(list.tagName).toBe('OL');
    expect(within(list).getAllByRole('listitem')).toHaveLength(3);
    const first = screen.getByRole('listitem', { name: 'Target mix' });
    expect(within(first).getByText('sliders')).toBeInTheDocument();
    const second = screen.getByRole('listitem', { name: 'Holdings' });
    expect(within(second).getByRole('button', { name: 'Edit' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 3, name: 'Target mix' })).toBeInTheDocument();
  });

  it('marks the variants: default, selected (the current step) and result (the yellow fill)', () => {
    render(
      <Flow>
        <FlowStep number={1} title="Plain" />
        <FlowStep number={2} title="Chosen" variant="selected" />
        <FlowStep number={3} title="Buy this" variant="result" headingLevel={2} />
      </Flow>
    );
    const plain = screen.getByRole('listitem', { name: 'Plain' });
    expect(plain).toHaveAttribute('data-variant', 'default');
    expect(plain).not.toHaveAttribute('aria-current');
    expect(plain).toHaveClass('shadow-hard', 'border-ink', 'bg-background');

    const chosen = screen.getByRole('listitem', { name: 'Chosen' });
    expect(chosen).toHaveAttribute('aria-current', 'step');
    expect(chosen).toHaveClass('ring-highlight');

    const result = screen.getByRole('listitem', { name: 'Buy this' });
    expect(result).toHaveAttribute('data-variant', 'result');
    expect(result).toHaveClass('bg-highlight', 'text-highlight-foreground');
    expect(screen.getByRole('heading', { level: 2, name: 'Buy this' })).toBeInTheDocument();
  });

  it('turns secondary text in a result step into ink so it passes 4.5:1 on the yellow', () => {
    render(
      <Flow>
        <FlowStep number={1} title="Buy this" variant="result">
          <p className="text-muted-foreground">$425</p>
        </FlowStep>
      </Flow>
    );
    const body = screen.getByText('$425').parentElement as HTMLElement;
    expect(body.className).toContain('[&_.text-muted-foreground]:text-highlight-foreground/80');
  });

  it("opens a step's math from the i beside its title, outside the heading, and shows none without math", async () => {
    const user = userEvent.setup();
    render(
      <Flow aria-label="Steps">
        <FlowStep number={1} title="Holdings" math={[{ expression: '4,500 + 850', result: '5,350' }]} />
        <FlowStep number={2} title={<span>Do this</span>} mathLabel="the plan" math={[{ heading: 'Roth IRA' }]} />
        <FlowStep number={3} title="After" math={[]} />
        <FlowStep number={4} title="Placement" math={null} />
      </Flow>
    );
    const holdings = screen.getByRole('listitem', { name: 'Holdings' });
    expect(within(holdings).getByRole('heading')).toHaveTextContent(/^1Holdings$/);
    await user.click(within(holdings).getByRole('button', { name: 'Show the math for Holdings' }));
    expect(screen.getByRole('dialog', { name: 'Show the math for Holdings' })).toHaveTextContent('4,500 + 850 = 5,350');
    expect(screen.getByRole('button', { name: 'Show the math for the plan' })).toBeInTheDocument();
    expect(within(screen.getByRole('listitem', { name: 'After' })).queryByRole('button')).not.toBeInTheDocument();
    expect(within(screen.getByRole('listitem', { name: 'Placement' })).queryByRole('button')).not.toBeInTheDocument();
  });

  it('hides a wire without a label and shows a labelled one', () => {
    const { container } = render(
      <ol>
        <FlowWire />
        <FlowWire label="$8,775 + $500 = $9,275" />
      </ol>
    );
    const [bare, labelled] = Array.from(container.querySelectorAll('li'));
    expect(bare).toHaveAttribute('aria-hidden', 'true');
    expect(labelled).not.toHaveAttribute('aria-hidden');
    expect(labelled).toHaveTextContent('$8,775 + $500 = $9,275');
    expect(screen.getAllByRole('listitem')).toHaveLength(1);
  });

  it('keeps the label chip on the yellow and the dotted line hidden from screen readers', () => {
    const { container } = render(
      <ol>
        <FlowWire label="$1,000" />
      </ol>
    );
    const chip = screen.getByText('$1,000');
    expect(chip).toHaveClass('bg-highlight', 'text-highlight-foreground', 'font-mono', 'text-chip');
    const line = container.querySelector('[data-wire]');
    expect(line).toHaveAttribute('aria-hidden', 'true');
    expect(line).toHaveTextContent('');
    expect(line?.className).toContain('before:wire-dots');
  });

  it('runs its wires continuously: the dots carry the wire-run animation, with no timer', () => {
    const { container } = render(
      <Flow aria-label="Steps">
        <FlowWire />
      </Flow>
    );
    expect(screen.getByRole('list', { name: 'Steps' })).not.toHaveAttribute('data-flowing');
    expect(container.querySelector('[data-wire]')?.className).toContain('wire-run:before:animate-flow-fall');
  });

  it('stops the wires only under reduced motion: the wire-run variant reads no pause attribute', () => {
    const css = readFileSync(resolve(__dirname, '../../../app/globals.css'), 'utf8');
    const variant = /@custom-variant wire-run \{([\s\S]*?)\n\}/.exec(css)?.[1] ?? '';
    expect(variant).toContain('@media (prefers-reduced-motion: no-preference)');
    expect(variant).toContain('@slot;');
    expect(css).not.toContain('data-motion');
  });
});
