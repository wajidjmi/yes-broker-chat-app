import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, inject, it } from 'vitest';
import {
  createDb,
  deletePushToken,
  deletePushTokens,
  pushTokensFor,
  savePushToken,
  upsertUserByPhone,
  type Database,
} from '../src';
import { uniqueTestPhone } from '../src/testing';

let db: Database;
beforeAll(() => {
  db = createDb(inject('databaseUrl'), { max: 5 });
});
afterAll(async () => {
  await db?.$client.end();
});

const newUser = () => upsertUserByPhone(db, uniqueTestPhone());
const token = () => `ExponentPushToken[${randomUUID()}]`;

describe('push tokens', () => {
  it('ek user ke kai phone; same token dobara = duplicate nahi', async () => {
    const u = await newUser();
    const [t1, t2] = [token(), token()];
    await savePushToken(db, u.id, t1, 'android');
    await savePushToken(db, u.id, t1, 'android');
    await savePushToken(db, u.id, t2, 'ios');
    expect((await pushTokensFor(db, [u.id])).map((r) => r.token).sort()).toEqual([t1, t2].sort());
  });

  it('phone pe doosra user login kare to token uska ho jaata hai (pehle wale ko notification nahi)', async () => {
    const [a, b] = [await newUser(), await newUser()];
    const t = token();
    await savePushToken(db, a.id, t, 'android');
    await savePushToken(db, b.id, t, 'android');
    expect(await pushTokensFor(db, [a.id])).toEqual([]);
    expect(await pushTokensFor(db, [b.id])).toEqual([{ userId: b.id, token: t }]);
  });

  it('logout: sirf apna token hatta hai; DeviceNotRegistered wale bulk mein', async () => {
    const [a, b] = [await newUser(), await newUser()];
    const [ta, tb] = [token(), token()];
    await savePushToken(db, a.id, ta, 'ios');
    await savePushToken(db, b.id, tb, 'ios');
    await deletePushToken(db, a.id, tb); // kisi aur ka — kuch nahi hota
    expect(await pushTokensFor(db, [b.id])).toHaveLength(1);
    await deletePushToken(db, a.id, ta);
    expect(await pushTokensFor(db, [a.id])).toEqual([]);
    await deletePushTokens(db, [tb]);
    expect(await pushTokensFor(db, [b.id])).toEqual([]);
  });
});
