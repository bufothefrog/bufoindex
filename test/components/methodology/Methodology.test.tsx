import React from 'react';
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import RetirementMethodologyPage, { metadata } from '@/app/(site)/tools/retirement-calculator/methodology/page';
import { Methodology } from '@/components/methodology/Methodology';
import { renderFormula, type RenderedFormula } from '@/components/methodology/renderLatex';
import { formulaRegistry } from '@/lib/formulas/registry';
import '@/lib/formulas/retirement-formulas';

const entries = formulaRegistry.getFormulasByCalculator('retirement');

function card(name: string): HTMLElement {
  return screen.getByRole('region', { name });
}

function chipNames(name: string): string[] {
  return within(card(name))
    .getAllByRole('button')
    .map((button) => button.textContent ?? '')
    .filter((text) => text !== 'Copy');
}

describe('Retirement methodology page', () => {
  it("sets the retirement calculator's color on its root", () => {
    const { container } = render(<RetirementMethodologyPage />);
    expect(container.firstElementChild).toHaveAttribute('data-calculator', 'retirement');
    expect(container.firstElementChild).toHaveClass('contents');
  });

  it('has a plain title and the link back to the calculator', () => {
    render(<RetirementMethodologyPage />);
    expect(metadata.title).toBe('Retirement methodology');
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Retirement methodology');
    expect(screen.getByRole('link', { name: 'Retirement calculator' })).toHaveAttribute('href', '/tools/retirement-calculator');
  });

  it('groups all eleven formulas under the four headings, in order, with their counts', () => {
    render(<RetirementMethodologyPage />);
    expect(screen.getAllByRole('heading', { level: 2 }).map((h) => h.textContent)).toEqual([
      'Core',
      'Intermediate',
      'Advanced',
      'Assumptions',
    ]);
    const expected: Record<string, string[]> = {
      core: ['Future Value of Investment', 'Present Value Calculation', 'Future Value of Ordinary Annuity', 'Contribution Timing'],
      intermediate: [
        'Required Retirement Balance',
        'Social Security Benefit Estimate',
        'Social Security Benefit at Claiming Age',
        'Annual Healthcare Cost in Retirement',
      ],
      advanced: ['Simulated Annual Return Draw', 'Monte Carlo Success Probability'],
      assumptions: ['Target-Date Glide Path Return'],
    };
    for (const [category, names] of Object.entries(expected)) {
      const section = document.getElementById(category);
      expect(section).not.toBeNull();
      const headings = within(section as HTMLElement).getAllByRole('heading', { level: 3 }).map((h) => h.textContent);
      expect(headings).toEqual(names);
    }
    expect(screen.getAllByRole('heading', { level: 3 })).toHaveLength(11);
    expect(screen.getByText('4 formulas', { selector: '#core span' })).toBeInTheDocument();
    expect(screen.getByText('2 formulas', { selector: '#advanced span' })).toBeInTheDocument();
    expect(screen.getByText('1 formula', { selector: '#assumptions span' })).toBeInTheDocument();
  });

  it('jump chips link to the four sections with their counts', () => {
    render(<RetirementMethodologyPage />);
    const nav = screen.getByRole('navigation', { name: 'Sections' });
    expect(within(nav).getAllByRole('link').map((link) => [link.textContent, link.getAttribute('href')])).toEqual([
      ['Core 4', '#core'],
      ['Intermediate 4', '#intermediate'],
      ['Advanced 2', '#advanced'],
      ['Assumptions 1', '#assumptions'],
    ]);
  });

  it('renders each formula with KaTeX and lists its variables with unit and constraint', () => {
    render(<RetirementMethodologyPage />);
    const fv = card('Future Value of Investment');
    expect(within(fv).getByRole('img', { name: 'Mathematical formula: FV = PV \\times (1 + r)^t' }).querySelector('.katex')).not.toBeNull();
    expect(within(fv).getByText('Present Value')).toBeInTheDocument();
    expect(within(fv).getByText('$, Must be ≥ 0')).toBeInTheDocument();
    expect(within(fv).getByText('decimal, Typically 0.01 to 0.15 (1% to 15%)')).toBeInTheDocument();
    // A variable with a unit and no constraint shows the unit alone.
    expect(within(card('Monte Carlo Success Probability')).getAllByText('paths')).toHaveLength(1);
  });

  it('chips open one panel at a time, closed by default, and say so with aria-expanded', async () => {
    const user = userEvent.setup();
    render(<RetirementMethodologyPage />);
    const fv = card('Future Value of Investment');
    expect(chipNames('Future Value of Investment')).toEqual(['Why', 'Example', 'Sources', 'Assumptions', 'Limitations']);
    const example = within(fv).getByRole('button', { name: 'Example' });
    const limits = within(fv).getByRole('button', { name: 'Limitations' });
    expect(example).toHaveAttribute('aria-expanded', 'false');
    expect(within(fv).queryByRole('region', { name: 'Example' })).toBeNull();

    await user.click(example);
    expect(example).toHaveAttribute('aria-expanded', 'true');
    const panel = within(fv).getByRole('region', { name: 'Example' });
    expect(example).toHaveAttribute('aria-controls', panel.id);
    // Each input shows the formula's own symbol, rendered like the formula.
    const inputs = panel.firstElementChild as HTMLElement;
    expect(within(inputs).getAllByRole('img').map((img) => img.getAttribute('aria-label'))).toEqual([
      'Mathematical formula: PV',
      'Mathematical formula: r',
      'Mathematical formula: t',
    ]);
    expect(Array.from(inputs.children).map((input) => input.lastChild?.textContent)).toEqual([' = 10,000', ' = 0.07', ' = 30']);
    expect(within(panel).getByText('76,122.55')).toBeInTheDocument();
    expect(within(panel).getAllByRole('listitem').map((li) => li.textContent)).toEqual([
      'Identify given values: PV = $10,000, r = 7% (0.07), t = 30 years',
      'Apply compound interest formula: FV = PV × (1 + r)^t',
      'Calculate: FV = $10,000 × (1.07)^30 = $10,000 × 7.612255 = $76,122.55',
    ]);

    await user.click(limits);
    expect(example).toHaveAttribute('aria-expanded', 'false');
    expect(limits).toHaveAttribute('aria-expanded', 'true');
    expect(within(fv).queryByRole('region', { name: 'Example' })).toBeNull();
    expect(within(fv).getByRole('region', { name: 'Limitations' })).toHaveTextContent('Ignores the impact of taxes on investment gains');

    await user.click(limits);
    expect(limits).toHaveAttribute('aria-expanded', 'false');
    expect(within(fv).queryByRole('region', { name: 'Limitations' })).toBeNull();
  });

  it('shows example inputs by their symbols, not their data keys', async () => {
    const user = userEvent.setup();
    render(<RetirementMethodologyPage />);
    const balance = card('Required Retirement Balance');
    await user.click(within(balance).getByRole('button', { name: 'Example' }));
    const panel = within(balance).getByRole('region', { name: 'Example' });
    expect(within(panel).getByRole('img', { name: 'Mathematical formula: I' }).parentElement).toHaveTextContent(/ = 50,000$/);
    expect(within(panel).getByRole('img', { name: 'Mathematical formula: SWR' }).parentElement).toHaveTextContent(/ = 0.04$/);
    expect(within(panel).getByText('1,250,000')).toBeInTheDocument();
    expect(panel.textContent).not.toContain('targetIncome');
  });

  it('lists the published sources and leaves out the lines that point into the code', async () => {
    const user = userEvent.setup();
    render(<RetirementMethodologyPage />);
    const mc = card('Monte Carlo Success Probability');
    await user.click(within(mc).getByRole('button', { name: 'Sources' }));
    expect(within(within(mc).getByRole('region', { name: 'Sources' })).getAllByRole('listitem').map((li) => li.textContent)).toEqual([
      "Metropolis, N. & Ulam, S. (1949), 'The Monte Carlo Method', Journal of the American Statistical Association",
      'Trinity Study on Safe Withdrawal Rates, for the survival framing this probability replaces',
    ]);
  });

  it('copies the formula LaTeX', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText } });
    render(<RetirementMethodologyPage />);
    await act(async () => {
      fireEvent.click(within(card('Present Value Calculation')).getByRole('button', { name: 'Copy' }));
    });
    expect(writeText).toHaveBeenCalledWith('PV = \\frac{FV}{(1 + r)^t}');
  });

  it('a formula with an empty section shows no chip for it', () => {
    const base = renderFormula(entries[0]);
    const sparse: RenderedFormula = { ...base, purpose: '  ', sources: [], limitations: [] };
    render(<Methodology formulas={[sparse]} />);
    expect(chipNames('Future Value of Investment')).toEqual(['Example', 'Assumptions']);
  });

  it('never prints a function name or a file path, with every panel opened', () => {
    const { container } = render(<RetirementMethodologyPage />);
    expect(Object.keys(renderFormula(entries[0]))).not.toEqual(expect.arrayContaining(['functionName']));
    expect(Object.keys(renderFormula(entries[0]))).not.toEqual(expect.arrayContaining(['filePath']));
    const secrets = entries.flatMap((entry) => [entry.functionName, entry.filePath]);
    expect(entries.map((entry) => entry.functionName)).toContain('runMonteCarloSimulation');
    expect(entries.every((entry) => entry.filePath.length > 0)).toBe(true);
    const check = () => {
      const html = container.innerHTML;
      expect(secrets.filter((secret) => html.includes(secret))).toEqual([]);
      expect(html).not.toMatch(/lib\/|\.ts\b|BufoIndex/);
    };
    check();
    for (const entry of entries) {
      for (const name of chipNames(entry.name)) {
        fireEvent.click(within(card(entry.name)).getByRole('button', { name }));
        check();
      }
    }
  });
});
