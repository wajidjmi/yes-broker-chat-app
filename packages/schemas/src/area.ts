import type { AreaUnit } from './enums';

/** 1 unit = kitne sqft. Bigha jaan-boojh kar nahi hai — har state mein alag hota hai. */
export const SQFT_PER_UNIT: Record<AreaUnit, number> = {
  sqft: 1,
  sqm: 10.7639,
  sqyd: 9,
  gaj: 9,
  acre: 43560,
};

export function toSqft(value: number, unit: AreaUnit): number {
  return value * SQFT_PER_UNIT[unit];
}

/** Rate per sqft, poore rupaye mein round kiya hua */
export function pricePerSqft(price: number, area: { value: number; unit: AreaUnit }): number {
  const sqft = toSqft(area.value, area.unit);
  if (sqft <= 0) throw new RangeError('Area 0 se zyada hona chahiye');
  return Math.round(price / sqft);
}
