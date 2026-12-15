import { afterEach, describe, expect, it } from 'vitest';
import { CHART_FONT_MONO_FALLBACK, getChartTheme } from '@/lib/chart-theme';

describe('getChartTheme', () => {
  const root = document.documentElement;

  afterEach(() => {
    root.removeAttribute('style');
  });

  it('wraps the CSS custom properties in hsl() and keeps the brand scale fixed', () => {
    root.style.setProperty('--primary', '106 29% 32%');
    root.style.setProperty('--border', '214.3 31.8% 91.4%');
    root.style.setProperty('--muted-foreground', '0 0% 65%');
    const theme = getChartTheme();
    expect(theme.primary).toBe('hsl(106 29% 32%)');
    expect(theme.grid).toBe('hsl(214.3 31.8% 91.4%)');
    expect(theme.muted).toBe('hsl(0 0% 65%)');
    expect(theme.tertiary).toBe('#5e8b4e');
    expect(theme.accent).toBe('#7fb069');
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

  it('reads the mono font from --font-mono', () => {
    root.style.setProperty('--font-mono', ' Menlo, monospace ');
    expect(getChartTheme().fontMono).toBe('Menlo, monospace');
  });

  it('falls back to the default mono stack when --font-mono is not set', () => {
    expect(getChartTheme().fontMono).toBe(CHART_FONT_MONO_FALLBACK);
    expect(CHART_FONT_MONO_FALLBACK.endsWith(', monospace')).toBe(true);
  });
});
