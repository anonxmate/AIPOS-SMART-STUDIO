import { defineConfig, devices } from '@playwright/test';

/**
 * Browser tests. Each run starts its own server on port 3200 with an in-memory database,
 * so no real data is touched and the usual dev server on port 3000 can keep running.
 */
const PORT = 3200;
const BASE_URL = `http://localhost:${PORT}`;

export default defineConfig({
  testDir: 'tests/e2e',
  fullyParallel: false,
  workers: 1,
  retries: 0, // the tests share state in order; a retry would start mid-story
  timeout: 60_000,
  expect: { timeout: 10_000 },
  reporter: [['list']],
  use: {
    baseURL: BASE_URL,
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: {
    command: 'npx tsx server.ts --sign-in-codes',
    url: `${BASE_URL}/api/health`,
    reuseExistingServer: false,
    timeout: 120_000,
    env: {
      // Pinned so nothing from the developer's shell or a local .env changes the run.
      PORT: String(PORT),
      BETTER_AUTH_URL: BASE_URL,
      APP_URL: BASE_URL,
      TRUSTED_ORIGINS: '',
      AIPOS_SETUP_TOKEN: '',
      DATABASE_URL: 'memory://',
      AIPOS_FILES_DIR: 'test-results/files',
      SUPABASE_URL: '',
      AIPOS_MAX_UPLOAD_MB: '',
      BETTER_AUTH_SECRET: 'e2e-only-secret-that-is-at-least-32-characters',
      AIPOS_HMR: 'off',
      AIPOS_SAMPLE_DATA: 'on', // the tests use the sample projects
      NODE_ENV: 'development',
    },
  },
});
