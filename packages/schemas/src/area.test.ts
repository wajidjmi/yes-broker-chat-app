import { describe, expect, it } from 'vitest';
import { pricePerSqft, toSqft } from './area';
import { AREA_UNITS } from './enums';

describe('toSqft', () => {
  it.each([
    [1, 'sqft', 1],
    [100, 'sqm', 1076.39],
    [200, 'gaj', 1800],
    [200, 'sqyd', 1800],
    [1, 'acre', 43560],
  ] as const)('%d %s = %d sqft', (value, unit, expected) => {
    expect(toSqft(value, unit)).toBeCloseTo(expected, 2);
  });

  it('har AREA_UNIT ka conversion defined hai', () => {
    for (const unit of AREA_UNITS) expect(toSqft(1, unit)).toBeGreaterThan(0);
  });
});

describe('pricePerSqft', () => {
  it('rate round karke deta hai', () => {
    expect(pricePerSqft(18_500_000, { value: 1650, unit: 'sqft' })).toBe(11212);
  });

  it('gaj mein diye plot ka rate sqft mein nikalta hai', () => {
    expect(pricePerSqft(9_000_000, { value: 200, unit: 'gaj' })).toBe(5000);
  });

  it('0 area pe error deta hai', () => {
    expect(() => pricePerSqft(100, { value: 0, unit: 'sqft' })).toThrow(RangeError);
  });
});
