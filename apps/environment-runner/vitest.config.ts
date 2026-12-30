import { resolve } from 'node:path';

import { defineConfig } from 'vitest/config';

export default defineConfig({
  resolve: { alias: { '@': resolve(import.meta.dirname, 'src') } },
  test: {
    environment: 'node',
    include: ['src/**/*.spec.ts', 'test/*.spec.ts'],
    // Image tests need Docker and a built image: pnpm test:image.
    exclude: ['test/*.image.spec.ts'],
    passWithNoTests: false,
  },
});
