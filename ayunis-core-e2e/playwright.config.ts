import { defineConfig, devices } from '@playwright/test';
import { config } from './src/config';

const setupDependencies = process.env.CI ? [] : ['setup'];

// Tests run against an already-running ./dev stack in e2e mode:
//   ./dev up --slot 2 --e2e && (cd ayunis-core-backend && pnpm seed)
// Slot 2 → frontend on 3021. Override with E2E_BASE_URL for other slots.
// Auth and org setup happen per worker via src/fixtures/test.ts + src/factories/.
export default defineConfig({
  testDir: '.',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  // Local runs share one machine with the dev stack (ts-node backend, Vite,
  // Docker). More workers = CPU contention = 30s-timeout cascades: every
  // worker creates its org at t=0 (bcrypt + MJML email rendering are
  // CPU-heavy) while Chromium records traces for all of them. CI runs the
  // compiled backend on a 4-vCPU runner, so it can use one worker per core.
  workers: 4,
  // CI shards the suite; the workflow merges the per-shard blobs into one
  // HTML report.
  reporter: process.env.CI
    ? [['blob'], ['list'], ['json', { outputFile: 'test-results/results.json' }]]
    : [['list'], ['json', { outputFile: 'test-results/results.json' }]],
  timeout: 30_000,
  expect: { timeout: 10_000 },
  use: {
    baseURL: config.baseURL,
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
    // Video recording costs real CPU per worker and multiplies the
    // contention above — keep it for retry artifacts only.
    video: process.env.CI ? 'on-first-retry' : 'off',
  },
  projects: [
    {
      name: 'setup',
      testMatch: /tests\/setup\/.*\.setup\.ts/,
      use: { ...devices['Desktop Chrome'] },
    },
    {
      name: 'chromium',
      testIgnore: [
        /tests\/setup\//,
        /tests\/feature-flags\/platform-feature-flags\.spec\.ts/,
        /pr-media\//,
      ],
      dependencies: setupDependencies,
      use: { ...devices['Desktop Chrome'] },
    },
    // Changes a platform-wide flag setting on the backend that leaves the
    // flags to the UI, which the "disabled" specs of the chromium project
    // rely on being unset: run on its own, after that project.
    {
      name: 'platform-feature-flags',
      testMatch: /tests\/feature-flags\/platform-feature-flags\.spec\.ts/,
      dependencies: setupDependencies,
      use: { ...devices['Desktop Chrome'] },
    },
    // Temporary PR-review media — run explicitly from CI when a pr-media/pr-N
    // scene branch exists. The normal test script pins --project=chromium.
    {
      name: 'pr-media',
      testMatch: /pr-media\/.*\.shots\.ts/,
      dependencies: setupDependencies,
      use: { ...devices['Desktop Chrome'] },
    },
  ],
});
