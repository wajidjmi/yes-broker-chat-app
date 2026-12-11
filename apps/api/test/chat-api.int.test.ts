import type { NestExpressApplication } from '@nestjs/platform-express';
import { uniqueTestPhone } from '@yes-broker/db/testing';
import type { AuthResponse, ConversationSummary } from '@yes-broker/schemas';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createTestApp, login as loginUser } from './helpers';

let app: NestExpressApplication;
const http = () => request(app.getHttpServer());

beforeAll(async () => {
  app = await createTestApp();
});

afterAll(async () => {
  await app?.close();
});

const login = (phone?: string): Promise<AuthResponse> => loginUser(app, phone);

describe('auth', () => {
  it('galat OTP pe 401', async () => {
    await http()
      .post('/v1/auth/otp/verify')
      .send({ phone: uniqueTestPhone(), otp: '000000' })
      .expect(401);
  });

  it('galat phone number pe 400 aur field ka naam', async () => {
    const res = await http().post('/v1/auth/otp/request').send({ phone: '123' }).expect(400);
    expect(res.body.issues[0].path).toBe('phone');
  });

  it('sahi OTP pe token milta hai, aur same number pe same user', async () => {
    const phone = uniqueTestPhone();
    const first = await login(phone);
    const second = await login(phone);
    expect(first.accessToken).toBeTruthy();
    expect(second.user.id).toBe(first.user.id);
  });

  it('push token: save (dobara bhi theek), galat token pe 400, logout pe hatta hai', async () => {
    const { accessToken } = await login();
    const auth = { Authorization: `Bearer ${accessToken}` };
    const token = `ExponentPushToken[${Date.now()}abc]`;
    await http()
      .put('/v1/me/push-token')
      .set(auth)
      .send({ token, platform: 'android' })
      .expect(204);
    await http()
      .put('/v1/me/push-token')
      .set(auth)
      .send({ token, platform: 'android' })
      .expect(204);
    await http()
      .put('/v1/me/push-token')
      .set(auth)
      .send({ token: 'kachra', platform: 'android' })
      .expect(400);
    await http().delete('/v1/me/push-token').set(auth).send({ token }).expect(204);
    await http().put('/v1/me/push-token').send({ token, platform: 'ios' }).expect(401);
  });

  it('bina token /me pe 401', async () => {
    await http().get('/v1/me').expect(401);
    await http().get('/v1/me').set('Authorization', 'Bearer kachra').expect(401);
  });

  it('naam set karke /me pe dikhta hai', async () => {
    const { accessToken } = await login();
    const auth = { Authorization: `Bearer ${accessToken}` };
    await http().patch('/v1/me').set(auth).send({ name: 'Ramesh Broker' }).expect(200);
    const me = await http().get('/v1/me').set(auth).expect(200);
    expect(me.body.name).toBe('Ramesh Broker');
  });
});

describe('conversations', () => {
  it('phone number se chat shuru hoti hai aur dono ki list mein aati hai', async () => {
    const a = await login();
    const b = await login();
    const res = await http()
      .post('/v1/conversations')
      .set('Authorization', `Bearer ${a.accessToken}`)
      .send({ phone: b.user.phone })
      .expect(201);
    const conv: ConversationSummary = res.body;
    expect(conv.peers.map((p) => p.id)).toEqual([b.user.id]);

    const bList = await http()
      .get('/v1/conversations')
      .set('Authorization', `Bearer ${b.accessToken}`)
      .expect(200);
    expect(bList.body.map((c: ConversationSummary) => c.id)).toContain(conv.id);
  });

  it('khud ke number se chat nahi', async () => {
    const a = await login();
    await http()
      .post('/v1/conversations')
      .set('Authorization', `Bearer ${a.accessToken}`)
      .send({ phone: a.user.phone })
      .expect(400);
  });

  it('doosre ki chat ke messages nahi padh sakte (403)', async () => {
    const [a, b, outsider] = [await login(), await login(), await login()];
    const { body: conv } = await http()
      .post('/v1/conversations')
      .set('Authorization', `Bearer ${a.accessToken}`)
      .send({ phone: b.user.phone });

    await http()
      .get(`/v1/conversations/${conv.id}/messages`)
      .set('Authorization', `Bearer ${a.accessToken}`)
      .expect(200, []);
    await http()
      .get(`/v1/conversations/${conv.id}/messages`)
      .set('Authorization', `Bearer ${outsider.accessToken}`)
      .expect(403);
  });
});
