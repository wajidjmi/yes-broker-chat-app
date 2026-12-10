import swc from 'unplugin-swc';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: { include: ['src/**/*.test.ts', 'test/**/*.e2e.test.ts'] },
  // Vitest ka esbuild decorator metadata nahi banata — NestJS DI ke liye SWC chahiye
  plugins: [swc.vite({ module: { type: 'es6' } })],
});
