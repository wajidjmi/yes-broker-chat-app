import 'reflect-metadata';
import path from 'node:path';
import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { AppModule } from './app.module';
import { ENV } from './config/config.module';
import type { Env } from './config/env';
import { configureApp } from './configure-app';

async function bootstrap() {
  loadLocalEnvFile();
  const app = await NestFactory.create<NestExpressApplication>(AppModule);
  configureApp(app);
  // SIGTERM pe DB connections band karke nikle — deploy ke waqt requests nahi tootengi
  app.enableShutdownHooks();
  const env = app.get<Env>(ENV);
  await app.listen(env.PORT, env.HOST);
}

/** Local dev mein repo root ka .env. Production mein env vars platform deta hai (wahi jeette hain). */
function loadLocalEnvFile() {
  try {
    process.loadEnvFile(path.resolve(__dirname, '../../../.env'));
  } catch {
    // .env nahi hai — theek hai
  }
}

void bootstrap();
