import { defineConfig } from 'vitest/config';
import path from 'path';

export default defineConfig({
  resolve: {
    alias: {
      '@': path.resolve(import.meta.dirname, './src'),
    },
  },
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts'],
    restoreMocks: true,
    env: {
      // Pin the timezone so date/streak/DST tests are deterministic everywhere.
      TZ: 'America/New_York',
    },
  },
});
