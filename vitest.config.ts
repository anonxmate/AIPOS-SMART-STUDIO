import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['tests/**/*.test.ts'],
    environment: 'node',
    restoreMocks: true,
    // API tests start an in-process Postgres (PGlite) and run migrations: ~3 s each, more under parallel load.
    testTimeout: 20_000,
    hookTimeout: 20_000,
    coverage: {
      provider: 'v8',
      include: ['server/**/*.ts'],
      exclude: ['server/seedData.ts'],
      reporter: ['text-summary', 'html'],
    },
  },
});
