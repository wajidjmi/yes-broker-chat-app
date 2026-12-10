import { describe, expect, it } from 'vitest';
import { MemoryPresenceStore } from './presence';

describe('MemoryPresenceStore', () => {
  it('pehla device connect = online, aakhri disconnect = offline', async () => {
    const p = new MemoryPresenceStore();
    expect(await p.connect('u1')).toBe(true); // phone
    expect(await p.connect('u1')).toBe(false); // web bhi
    expect(await p.disconnect('u1')).toBe(false); // web band, phone abhi bhi on
    expect(await p.onlineUserIds(['u1', 'u2'])).toEqual(new Set(['u1']));
    expect(await p.disconnect('u1')).toBe(true);
    expect(await p.onlineUserIds(['u1'])).toEqual(new Set());
  });
});
