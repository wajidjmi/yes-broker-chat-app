import { createServer } from 'node:http';
import path from 'node:path';
import { createAdapter } from '@socket.io/redis-adapter';
import { createTokenService, RedisRateLimiter } from '@yes-broker/auth';
import { createDb } from '@yes-broker/db';
import { Redis } from 'ioredis';
import { loadEnv } from './env';
import { RedisPresenceStore } from './presence';
import { ExpoPushSender } from './push';
import { createChatServer } from './server';

/** Local dev mein repo root ka .env. Production mein env vars platform deta hai (wahi jeette hain). */
function loadLocalEnvFile() {
  try {
    process.loadEnvFile(path.resolve(__dirname, '../../../.env'));
  } catch {
    // .env nahi hai — theek hai
  }
}

async function main() {
  loadLocalEnvFile();
  const env = loadEnv();
  const db = createDb(env.DATABASE_URL, { max: env.DATABASE_POOL_MAX });
  const pub = new Redis(env.REDIS_URL);
  const sub = pub.duplicate();

  // Load balancer health check
  const http = createServer((req, res) => {
    res.writeHead(req.url === '/health' ? 200 : 404).end();
  });

  const chat = createChatServer(http, {
    db,
    tokens: createTokenService(env.JWT_SECRET),
    presence: new RedisPresenceStore(pub),
    adapter: createAdapter(pub, sub),
    rateLimiter: new RedisRateLimiter(pub),
    corsOrigins: env.CORS_ORIGINS,
    push: env.PUSH_ENABLED ? new ExpoPushSender({ accessToken: env.EXPO_ACCESS_TOKEN }) : undefined,
  });

  http.listen(env.PORT, env.HOST, () => {
    console.info(`[chat] gateway listening on ${env.HOST}:${env.PORT}`);
  });

  // Deploy/restart: connections band karo → clients apne aap (random delay ke saath) dusre server pe reconnect
  const shutdown = async () => {
    console.info('[chat] shutting down…');
    await chat.close();
    await Promise.allSettled([db.$client.end(), pub.quit(), sub.quit()]);
    process.exit(0);
  };
  process.once('SIGTERM', shutdown);
  process.once('SIGINT', shutdown);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
