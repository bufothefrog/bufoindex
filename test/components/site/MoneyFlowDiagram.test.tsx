import React from 'react';
import { describe, expect, it } from 'vitest';
import { render } from '@testing-library/react';
import MoneyFlowDiagram from '@/app/(site)/components/MoneyFlowDiagram';

describe('MoneyFlowDiagram wires', () => {
  it('carry the running class on both drawings, with no flowing prop to turn it off', () => {
    const { container } = render(
      <MoneyFlowDiagram values={{ paycheck: null, invest: null, rebalance: null, leverage: null, retirement: null }} />
    );
    expect(container.querySelector('g.wire-dash')?.getAttribute('class')).toContain('wire-run:animate-flow-dash');
    const squares = container.querySelectorAll('.wire-squares');
    expect(squares.length).toBeGreaterThan(0);
    squares.forEach((node) => expect(node.getAttribute('class')).toContain('wire-run:animate-flow-fall'));
  });
});
