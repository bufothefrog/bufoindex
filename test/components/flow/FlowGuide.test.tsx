/**
 * The guided-flow parts: FlowNext (the primary Next inside a step), FlowAdd
 * (the "+ name" list item) and FlowStep's appear and focusOnMount, which a
 * guided page sets on the stage it has just revealed.
 */

import React, { useState } from 'react';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { Flow, FlowAdd, FlowNext, FlowStep } from '@/components/flow';

function Guided() {
  const [shown, setShown] = useState(1);
  const [opened, setOpened] = useState(false);
  return (
    <Flow aria-label="Steps">
      <FlowStep number={1} title="Goal">
        {shown === 1 && <FlowNext onClick={() => setShown(2)} />}
      </FlowStep>
      {shown > 1 && <FlowStep number={2} title="About you" appear focusOnMount={!opened} onFocused={() => setOpened(true)} />}
      {shown > 1 && <FlowAdd name="Year by year" onClick={() => setShown(3)} appear />}
    </Flow>
  );
}

describe('a guided flow', () => {
  it('Next reveals the next stage, which fades in and takes focus on its title', async () => {
    const user = userEvent.setup();
    render(<Guided />);
    const next = screen.getByRole('button', { name: 'Next' });
    // The primary button, with its dots.
    expect(next.className).toContain('shadow-hard');
    expect(next.querySelector('[data-button-dots]')).not.toBeNull();
    await user.click(next);
    const about = screen.getByRole('listitem', { name: 'About you' });
    expect(about.className).toContain('panel-open');
    expect(document.activeElement).toBe(screen.getByRole('heading', { name: 'About you' }));
    expect(screen.getByRole('heading', { name: 'About you' })).toHaveAttribute('tabindex', '-1');
    expect(screen.queryByRole('button', { name: 'Next' })).not.toBeInTheDocument();
  });

  it('"+ name" is a button in a list item of the flow', async () => {
    const onClick = vi.fn();
    render(
      <Flow aria-label="Steps">
        <FlowAdd name="Assumptions" onClick={onClick} />
      </Flow>
    );
    const item = within(screen.getByRole('list', { name: 'Steps' })).getByRole('listitem');
    expect(item.className).not.toContain('panel-open');
    await userEvent.setup().click(within(item).getByRole('button', { name: '+ Assumptions' }));
    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it('a step that is not fresh is not focusable and does not move focus', () => {
    render(
      <Flow>
        <FlowStep number={1} title="Plain" />
      </Flow>
    );
    expect(screen.getByRole('heading', { name: 'Plain' })).not.toHaveAttribute('tabindex');
    expect(screen.getByRole('listitem', { name: 'Plain' }).className).not.toContain('panel-open');
    expect(document.activeElement).toBe(document.body);
  });
});
