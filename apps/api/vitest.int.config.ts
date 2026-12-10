import { defineConfig } from 'vitest/config';
import base from './vitest.config';

// Base ke plugins (SWC) same, lekin sirf integration tests — asli DB ke saath
export default defineConfig({
  ...base,
  test: {
    include: ['test/**/*.int.test.ts'],
    globalSetup: ['test/global-setup.ts'],
    hookTimeout: 180_000,
  },
});
