import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['tests/**/*.test.ts'],
    environment: 'node',
    restoreMocks: true,
    unstubEnvs: true,
    // The tests are written against the sample projects.
    env: { AIPOS_SAMPLE_DATA: 'on' },
    // API tests start an in-process Postgres (PGlite) and run migrations: ~3 s each, more under parallel load.
    // Every file starting its own database at the same moment could time out the first setup.
    maxWorkers: 4,
    testTimeout: 60_000,
    hookTimeout: 60_000,
    coverage: {
      provider: 'v8',
      include: ['server/**/*.ts'],
      exclude: ['server/seedData.ts'],
      reporter: ['text-summary', 'html'],
    },
  },
});
