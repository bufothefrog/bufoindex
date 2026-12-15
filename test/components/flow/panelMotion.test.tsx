/**
 * Panels that open in place slide in (the shared panel-open class), only
 * once the visitor has pressed something: a Show math that comes back on
 * load appears at once. Chips, pills and text buttons press.
 */

import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { AddLink, Chip, MathPanel, Pill, SettingChips, TextButton } from '@/components/flow';

const LINES = [{ expression: '1 + 1', result: '2' }];

describe('panel motion', () => {
  it('MathPanel: no slide when open from the start or opened before any press, a slide when opened after one', () => {
    const { rerender } = render(<MathPanel open lines={LINES} />);
    expect(screen.getByTestId('math-panel')).not.toHaveClass('panel-open');
    rerender(<MathPanel open={false} lines={LINES} />);
    fireEvent.pointerDown(window);
    rerender(<MathPanel open lines={LINES} />);
    expect(screen.getByTestId('math-panel')).toHaveClass('panel-open');
  });

  it('SettingChips: each panel slides in as it opens', async () => {
    const user = userEvent.setup();
    render(
      <SettingChips
        panels={[
          { id: 'age', chip: 'Age 30', name: 'Age', content: () => <p>age fields</p> },
          { id: 'pay', chip: 'Pay $90,000', name: 'Pay', content: () => <p>pay fields</p> },
        ]}
      />
    );
    await user.click(screen.getByRole('button', { name: 'Age 30' }));
    expect(screen.getByRole('region', { name: 'Age' })).toHaveClass('panel-open');
    await user.click(screen.getByRole('button', { name: 'Pay $90,000' }));
    expect(screen.getByRole('region', { name: 'Pay' })).toHaveClass('panel-open');
  });

  it('the small controls press: chips and pills shrink, text buttons dip', () => {
    render(
      <>
        <Chip onClick={() => {}}>chip</Chip>
        <Pill>pill</Pill>
        <TextButton>text</TextButton>
        <AddLink>+ Add</AddLink>
      </>
    );
    expect(screen.getByRole('button', { name: 'chip' })).toHaveClass('press-shrink');
    expect(screen.getByRole('button', { name: 'pill' })).toHaveClass('press-shrink');
    expect(screen.getByRole('button', { name: 'text' })).toHaveClass('press-dip');
    expect(screen.getByRole('button', { name: '+ Add' })).toHaveClass('press-dip');
  });
});
