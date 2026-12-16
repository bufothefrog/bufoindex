/**
 * Panels that open in place slide in (the shared panel-open class). Chips,
 * pills and text buttons press.
 */

import React from 'react';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { AddLink, Chip, Pill, SettingChips, TextButton } from '@/components/flow';

describe('panel motion', () => {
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
