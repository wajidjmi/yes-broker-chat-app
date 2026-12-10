import { describe, expect, it } from 'vitest';
import { TINY_PNG } from '../../test/fixtures';
import { detectImageType } from './media.storage';

describe('detectImageType', () => {
  it('asli bytes se type pehchanta hai', () => {
    expect(detectImageType(TINY_PNG)).toBe('png');
    expect(detectImageType(Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00]))).toBe('jpg');
    expect(
      detectImageType(Buffer.concat([Buffer.from('RIFF'), Buffer.alloc(4), Buffer.from('WEBP')])),
    ).toBe('webp');
  });

  it('kuch aur ho to null (naam .jpg ho tab bhi)', () => {
    expect(detectImageType(Buffer.from('<svg onload=alert(1)>'))).toBeNull();
    expect(detectImageType(Buffer.from('GIF89a'))).toBeNull();
    expect(detectImageType(Buffer.alloc(0))).toBeNull();
  });
});
