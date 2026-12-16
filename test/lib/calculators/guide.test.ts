/** The guided flow's reveal state (lib/calculators/guide.ts), for any shape: retirement's four what-ifs and paycheck's three. */

import { describe, expect, it } from 'vitest';
import { advanceGuide, readGuide, startGuide } from '@/lib/calculators/guide';

const SHAPE = { stages: 4, extras: 4 };

describe('readGuide', () => {
  it('keeps two whole counts, clamped to the shape', () => {
    expect(readGuide({ reached: 2, open: 0 }, SHAPE)).toEqual({ reached: 2, open: 0 });
    expect(readGuide({ reached: 9, open: 7 }, SHAPE)).toEqual({ reached: 4, open: 4 });
    expect(readGuide({ reached: 0, open: -1 }, SHAPE)).toEqual({ reached: 1, open: 0 });
  });

  it('opens no what-if before the last main stage', () => {
    expect(readGuide({ reached: 3, open: 2 }, SHAPE)).toEqual({ reached: 3, open: 0 });
  });

  it('drops anything else', () => {
    expect(readGuide(undefined, SHAPE)).toBeNull();
    expect(readGuide(null, SHAPE)).toBeNull();
    expect(readGuide('all', SHAPE)).toBeNull();
    expect(readGuide({ reached: 2 }, SHAPE)).toBeNull();
    expect(readGuide({ reached: 2.5, open: 0 }, SHAPE)).toBeNull();
  });
});

describe('startGuide', () => {
  it('a stored state wins', () => {
    expect(startGuide({ reached: 2, open: 0 }, true, SHAPE)).toEqual({ reached: 2, open: 0 });
  });

  it('a returning visitor with no stored state sees everything', () => {
    expect(startGuide(undefined, true, SHAPE)).toEqual({ reached: 4, open: 4 });
  });

  it('a new visitor starts at the first stage', () => {
    expect(startGuide(undefined, false, SHAPE)).toEqual({ reached: 1, open: 0 });
    expect(startGuide({ reached: 'x' }, false, SHAPE)).toEqual({ reached: 1, open: 0 });
  });
});

describe('advanceGuide', () => {
  it('reveals the main stages, then opens the what-ifs one at a time, then stays', () => {
    const seen = [{ reached: 1, open: 0 }];
    for (let i = 0; i < 8; i++) seen.push(advanceGuide(seen[seen.length - 1], SHAPE));
    expect(seen.map((s) => `${s.reached}/${s.open}`)).toEqual(['1/0', '2/0', '3/0', '4/0', '4/1', '4/2', '4/3', '4/4', '4/4']);
  });
});

describe('another shape: four main stages and three what-ifs, as paycheck', () => {
  const PAYCHECK = { stages: 4, extras: 3 };

  it('clamps a stored state to its own what-ifs', () => {
    expect(readGuide({ reached: 4, open: 4 }, PAYCHECK)).toEqual({ reached: 4, open: 3 });
    expect(startGuide(undefined, true, PAYCHECK)).toEqual({ reached: 4, open: 3 });
    expect(startGuide(undefined, false, PAYCHECK)).toEqual({ reached: 1, open: 0 });
  });

  it('stops after its third what-if', () => {
    expect(advanceGuide({ reached: 4, open: 2 }, PAYCHECK)).toEqual({ reached: 4, open: 3 });
    expect(advanceGuide({ reached: 4, open: 3 }, PAYCHECK)).toEqual({ reached: 4, open: 3 });
  });
});
