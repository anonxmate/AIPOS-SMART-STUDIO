import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['tests/**/*.test.ts'],
    environment: 'node',
    restoreMocks: true,
    coverage: {
      provider: 'v8',
      include: ['server/**/*.ts'],
      exclude: ['server/seedData.ts'],
      reporter: ['text-summary', 'html'],
    },
  },
});
