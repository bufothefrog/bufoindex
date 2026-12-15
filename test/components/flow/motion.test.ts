import { afterEach, describe, expect, it } from 'vitest';
import { motionMs } from '@/components/flow/motion';

afterEach(() => document.documentElement.style.removeProperty('--motion-test'));

describe('motionMs', () => {
  it('reads seconds and milliseconds, and falls back on anything else', () => {
    const root = document.documentElement.style;
    root.setProperty('--motion-test', '4s');
    expect(motionMs('--motion-test', 1)).toBe(4000);
    root.setProperty('--motion-test', '250ms');
    expect(motionMs('--motion-test', 1)).toBe(250);
    // A minified stylesheet writes 0.28s as .28s.
    root.setProperty('--motion-test', '.28s');
    expect(motionMs('--motion-test', 1)).toBe(280);
    root.setProperty('--motion-test', 'soon');
    expect(motionMs('--motion-test', 7)).toBe(7);
    expect(motionMs('--motion-unset', 2000)).toBe(2000);
  });
});
