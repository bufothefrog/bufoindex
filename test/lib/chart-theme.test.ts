import { afterEach, describe, expect, it } from 'vitest';
import { CHART_FONT_MONO_FALLBACK, getChartTheme } from '@/lib/chart-theme';

describe('getChartTheme', () => {
  const root = document.documentElement;

  afterEach(() => {
    root.removeAttribute('style');
  });

  it('wraps the CSS custom properties in hsl()', () => {
    root.style.setProperty('--border', '0 0% 89.8%');
    root.style.setProperty('--muted-foreground', '0 0% 42%');
    const theme = getChartTheme();
    expect(theme.grid).toBe('hsl(0 0% 89.8%)');
    expect(theme.muted).toBe('hsl(0 0% 42%)');
  });

  it('reads the Marigold ink and yellow', () => {
    root.style.setProperty('--ink', '0 0% 6.7%');
    root.style.setProperty('--highlight', '50.1 100% 68%');
    root.style.setProperty('--highlight-foreground', '0 0% 6.7%');
    const theme = getChartTheme();
    expect(theme.ink).toBe('hsl(0 0% 6.7%)');
    expect(theme.highlight).toBe('hsl(50.1 100% 68%)');
    expect(theme.highlightText).toBe('hsl(0 0% 6.7%)');
  });

  it("reads the highlight from inside a calculator scope, the root's elsewhere", () => {
    root.style.setProperty('--highlight', '50.1 100% 68%');
    root.style.setProperty('--highlight-foreground', '0 0% 6.7%');
    const style = document.createElement('style');
    style.textContent = "[data-calculator='leverage'] { --highlight: 15.9 100% 77.1%; }";
    document.head.appendChild(style);
    const page = document.createElement('div');
    page.setAttribute('data-calculator', 'leverage');
    const chart = document.createElement('div');
    page.appendChild(chart);
    document.body.appendChild(page);
    try {
      expect(getChartTheme(chart).highlight).toBe('hsl(15.9 100% 77.1%)');
      expect(getChartTheme(chart).highlightText).toBe('hsl(0 0% 6.7%)');
      expect(getChartTheme(null).highlight).toBe('hsl(50.1 100% 68%)');
      expect(getChartTheme().highlight).toBe('hsl(50.1 100% 68%)');
    } finally {
      page.remove();
      style.remove();
    }
  });

  it('reads the mono font from --font-mono', () => {
    root.style.setProperty('--font-mono', ' Menlo, monospace ');
    expect(getChartTheme().fontMono).toBe('Menlo, monospace');
  });

  it('falls back to the default mono stack when --font-mono is not set', () => {
    expect(getChartTheme().fontMono).toBe(CHART_FONT_MONO_FALLBACK);
    expect(CHART_FONT_MONO_FALLBACK.endsWith(', monospace')).toBe(true);
  });
});
