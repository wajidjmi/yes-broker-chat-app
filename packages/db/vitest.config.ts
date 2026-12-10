import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['test/**/*.int.test.ts'],
    // Ek hi PostGIS container saari test files ke liye
    globalSetup: ['test/global-setup.ts'],
    hookTimeout: 180_000,
    testTimeout: 30_000,
  },
});
