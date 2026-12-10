import { defineConfig, devices } from '@playwright/test';

/**
 * Web E2E: asli browser mein app + asli API/chat gateway.
 * Pehle chalao: `pnpm db:up && pnpm dev` (backend) aur `pnpm web` (app, port 8081).
 */
export default defineConfig({
  testDir: './e2e',
  timeout: 60_000,
  expect: { timeout: 10_000 },
  use: {
    baseURL: process.env.E2E_BASE_URL ?? 'http://localhost:8081',
    ...devices['Pixel 7'],
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  outputDir: './e2e/.results',
});
