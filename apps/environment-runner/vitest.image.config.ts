import { resolve } from 'node:path';

import { defineConfig } from 'vitest/config';

// Runs the built image against a fake Core on the Docker host. Needs Docker
// and ENVIRONMENT_RUNNER_IMAGE, the image to test.
export default defineConfig({
  resolve: { alias: { '@': resolve(import.meta.dirname, 'src') } },
  test: {
    environment: 'node',
    include: ['test/*.image.spec.ts'],
    testTimeout: 120_000,
    hookTimeout: 60_000,
    fileParallelism: false,
  },
});
