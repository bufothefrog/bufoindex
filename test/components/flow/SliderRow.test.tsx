/**
 * SliderRow: the slider and the typed box are both named by the label; a
 * typed value commits on Enter or blur, clamped to the bounds (inputMax can
 * raise the upper one past the slider); Escape drops
 * the draft; an error marks both invalid and describes them; disabled
 * disables both.
 */

import React, { useState } from 'react';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, it, expect, beforeAll, afterAll, vi } from 'vitest';
import { MoneySliderRow, RangeSliderRow, SliderRow, type SliderRowProps } from '@/components/flow';
import { ResizeObserverStub } from '@/test/utils/resizeObserver';

beforeAll(() => {
  vi.stubGlobal('ResizeObserver', ResizeObserverStub);
});

afterAll(() => {
  vi.unstubAllGlobals();
});

function Harness({ initial = 60, onChange, ...rest }: Partial<SliderRowProps> & { initial?: number }) {
  const [value, setValue] = useState(initial);
  return (
    <SliderRow
      name="us"
      label="US stocks"
      value={value}
      onChange={(next) => {
        setValue(next);
        onChange?.(next);
      }}
      min={0}
      max={100}
      suffix="%"
      {...rest}
    />
  );
}

describe('SliderRow', () => {
  it('puts an action in a fourth column after the typed value', () => {
    const { container } = render(<Harness action={<button type="button">Remove</button>} />);
    const grid = container.querySelector('.grid')!;
    expect(grid.className).toContain('_auto]');
    expect(grid.lastElementChild).toBe(screen.getByRole('button', { name: 'Remove' }));
  });

  it('names the slider and the box by the label and shows no help text', () => {
    const { container } = render(<Harness />);
    const slider = screen.getByRole('slider', { name: 'US stocks' });
    expect(slider).toHaveAttribute('aria-valuenow', '60');
    expect(screen.getByRole('textbox', { name: 'US stocks' })).toHaveValue('60%');
    expect(container.querySelectorAll('p')).toHaveLength(0);
  });

  it('commits a typed value on Enter, clamped to the bounds', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<Harness onChange={onChange} />);
    const box = screen.getByRole('textbox', { name: 'US stocks' });
    await user.clear(box);
    await user.type(box, '45{Enter}');
    expect(onChange).toHaveBeenLastCalledWith(45);
    expect(screen.getByRole('slider', { name: 'US stocks' })).toHaveAttribute('aria-valuenow', '45');

    await user.clear(box);
    await user.type(box, '250');
    await user.tab();
    expect(onChange).toHaveBeenLastCalledWith(100);
  });

  it('lets a typed value pass the slider max up to inputMax, with the thumb at the end', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<Harness initial={500} max={2000} inputMax={10000} prefix="$" suffix={undefined} onChange={onChange} />);
    const box = screen.getByRole('textbox', { name: 'US stocks' });
    await user.clear(box);
    await user.type(box, '5000{Enter}');
    expect(onChange).toHaveBeenLastCalledWith(5000);
    expect(box).toHaveValue('$5,000');
    expect(screen.getByRole('slider', { name: 'US stocks' })).toHaveAttribute('aria-valuenow', '2000');
    await user.clear(box);
    await user.type(box, '20000{Enter}');
    expect(onChange).toHaveBeenLastCalledWith(10000);
  });

  it('drops the draft on Escape and ignores text that is not a number', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<Harness onChange={onChange} />);
    const box = screen.getByRole('textbox', { name: 'US stocks' });
    await user.clear(box);
    await user.type(box, '12{Escape}');
    expect(box).toHaveValue('60%');
    await user.clear(box);
    await user.type(box, 'abc{Enter}');
    expect(box).toHaveValue('60%');
    expect(onChange).not.toHaveBeenCalled();
  });

  it('writes the prefix into the box and strips it, and grouping commas, when parsing', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<Harness initial={500} max={2000} prefix="$" suffix={undefined} onChange={onChange} />);
    const box = screen.getByRole('textbox', { name: 'US stocks' });
    expect(box).toHaveValue('$500');
    await user.clear(box);
    await user.type(box, '$1,250{Enter}');
    expect(onChange).toHaveBeenLastCalledWith(1250);
    expect(box).toHaveValue('$1,250');
  });

  it('rounds a slider step such as 0.1 without binary noise', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<Harness initial={0.5} step={0.1} max={3} onChange={onChange} />);
    const slider = screen.getByRole('slider', { name: 'US stocks' });
    slider.focus();
    await user.keyboard('{ArrowRight}');
    expect(onChange).toHaveBeenLastCalledWith(0.6);
  });

  it('marks both controls invalid and describes them by the error', () => {
    render(<Harness error="Targets add up to more than 100%." />);
    const slider = screen.getByRole('slider', { name: 'US stocks' });
    const box = screen.getByRole('textbox', { name: 'US stocks' });
    expect(slider).toHaveAttribute('aria-invalid', 'true');
    expect(box).toHaveAttribute('aria-invalid', 'true');
    expect(slider).toHaveAccessibleDescription('Targets add up to more than 100%.');
    expect(box).toHaveAccessibleDescription('Targets add up to more than 100%.');
  });

  it('marks the row invalid without a message', () => {
    render(<Harness invalid />);
    expect(screen.getByRole('textbox', { name: 'US stocks' })).toHaveAttribute('aria-invalid', 'true');
  });

  it('disables both controls', () => {
    render(<Harness disabled />);
    expect(screen.getByRole('textbox', { name: 'US stocks' })).toBeDisabled();
    expect(screen.getByRole('slider', { name: 'US stocks' })).toHaveAttribute('data-disabled');
  });
});

describe('MoneySliderRow', () => {
  function Money({ initial }: { initial: number }) {
    const [value, setValue] = useState(initial);
    return <MoneySliderRow name="bills" label="Bills a month" value={value} onChange={setValue} min={0} floor={8000} />;
  }

  it('spans twice the amount, at least its floor, and grows when a typed amount passes it', async () => {
    const user = userEvent.setup();
    render(<Money initial={3000} />);
    const slider = screen.getByRole('slider', { name: 'Bills a month' });
    expect(slider).toHaveAttribute('aria-valuemax', '8000');
    const box = screen.getByRole('textbox', { name: 'Bills a month' });
    await user.clear(box);
    await user.type(box, '12500{Enter}');
    expect(box).toHaveValue('$12,500');
    expect(slider).toHaveAttribute('aria-valuemax', '25000');
    // It does not shrink back while the page is open.
    await user.clear(box);
    await user.type(box, '100{Enter}');
    expect(slider).toHaveAttribute('aria-valuemax', '25000');
  });

  it('gives the label a wider phone column when asked', () => {
    const { container } = render(
      <SliderRow name="wide" label="Bills a month" value={1} onChange={() => undefined} min={0} max={10} labelWidth="wide" />
    );
    expect(container.querySelector('.grid')?.className).toContain('grid-cols-[minmax(0,90px)');
  });
});

describe('RangeSliderRow', () => {
  function Range({ initial, onChange }: { initial: [number, number]; onChange?: (value: [number, number]) => void }) {
    const [value, setValue] = useState(initial);
    return (
      <RangeSliderRow
        label="Fun a month"
        value={value}
        onChange={(next) => {
          setValue(next);
          onChange?.(next);
        }}
        thumbLabels={['Fun at least', 'Fun at most']}
        floor={2000}
      />
    );
  }

  it('names each thumb, shows "$A - $B" and spans its floor', () => {
    render(<Range initial={[300, 600]} />);
    const low = screen.getByRole('slider', { name: 'Fun at least' });
    const high = screen.getByRole('slider', { name: 'Fun at most' });
    expect(low).toHaveAttribute('aria-valuenow', '300');
    expect(high).toHaveAttribute('aria-valuenow', '600');
    expect(high).toHaveAttribute('aria-valuemax', '2000');
    expect(screen.getByRole('group', { name: 'Fun a month' })).toHaveTextContent('$300 - $600');
  });

  it('moves each thumb by $10 from the keyboard, and the low end never passes the high one', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<Range initial={[580, 600]} onChange={onChange} />);
    screen.getByRole('slider', { name: 'Fun at most' }).focus();
    await user.keyboard('{ArrowRight}');
    expect(onChange).toHaveBeenLastCalledWith([580, 610]);
    screen.getByRole('slider', { name: 'Fun at least' }).focus();
    await user.keyboard('{ArrowRight}{ArrowRight}{ArrowRight}{ArrowRight}');
    const [low, high] = onChange.mock.calls[onChange.mock.calls.length - 1][0] as [number, number];
    expect(low).toBeLessThanOrEqual(high);
    expect(screen.getByRole('group', { name: 'Fun a month' })).toHaveTextContent(`$${low} - $${high}`);
  });

  it('grows when the high end passes the slider', () => {
    render(<Range initial={[300, 2500]} />);
    expect(screen.getByRole('slider', { name: 'Fun at most' })).toHaveAttribute('aria-valuemax', '5000');
  });
});
