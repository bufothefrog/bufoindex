import { describe, expect, it } from 'vitest';
import { compactTick, niceStep, ownUnitTick, percentTick, rangeTicks, valueTicks } from '@/lib/chart-scale';

describe('chart scale', () => {
  it('round steps', () => {
    expect(niceStep(379_000)).toBe(400_000);
    expect(niceStep(0.3)).toBeCloseTo(0.4);
    expect(niceStep(20)).toBe(20);
    expect(niceStep(2.2)).toBe(2.5);
    expect(niceStep(6)).toBe(10);
    expect(niceStep(0)).toBe(1);
    expect(niceStep(Number.NaN)).toBe(1);
  });

  it('value ticks from 0 past the max', () => {
    expect(valueTicks(1_137_552, 4)).toEqual([0, 400_000, 800_000, 1_200_000]);
    expect(valueTicks(31.7, 4)).toEqual([0, 20, 40]);
    expect(valueTicks(0, 4)).toEqual([0, 1]);
    expect(valueTicks(-5, 4)).toEqual([0, 1]);
  });

  it('age ticks from the start', () => {
    expect(rangeTicks(30, 90, 7)).toEqual([30, 40, 50, 60, 70, 80, 90]);
    expect(rangeTicks(30, 90, 4)).toEqual([30, 50, 70, 90]);
    expect(rangeTicks(45, 70, 4)).toEqual([45, 55, 65, 70]);
    expect(rangeTicks(37, 90, 7)).toEqual([37, 47, 57, 67, 77, 87]);
    expect(rangeTicks(37, 92, 7)).toEqual([37, 47, 57, 67, 77, 87, 92]);
    expect(rangeTicks(60, 60, 4)).toEqual([60]);
    expect(rangeTicks(60, 62, 7)).toEqual([60, 61, 62]);
  });

  it('short labels', () => {
    expect(compactTick(0)).toBe('0');
    expect(compactTick(400_000, 1_200_000)).toBe('0.4M');
    expect(compactTick(400_000)).toBe('400K');
    expect(compactTick(120_000, 120_000)).toBe('120K');
    expect(compactTick(1_200_000)).toBe('1.2M');
    expect(compactTick(2_250_000)).toBe('2.25M');
    expect(compactTick(50_000)).toBe('50K');
    expect(compactTick(2_500)).toBe('2.5K');
    expect(compactTick(40)).toBe('40');
    expect(percentTick(20)).toBe('20%');
    expect(percentTick(2.5)).toBe('2.5%');
  });

  it('ticks each in its own unit', () => {
    expect([0, 250_000, 500_000, 750_000, 1_000_000, 1_250_000].map(ownUnitTick)).toEqual(['0', '250K', '500K', '750K', '1M', '1.25M']);
    expect(ownUnitTick(400)).toBe('400');
    expect(valueTicks(922_371, 5)).toEqual([0, 250_000, 500_000, 750_000, 1_000_000]);
  });
});
