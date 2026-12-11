import { defineConfig } from 'orval';

export default defineConfig({
  api: {
    input: {
      target: '../openapi/core.openapi.json',
    },
    output: {
      target: './src/clients/generated',
      client: 'axios',
      httpClient: 'axios',
      mode: 'split',
      mock: false,
      clean: true,
      override: {
        mutator: {
          path: './src/clients/playwright-api-client.ts',
          name: 'playwrightApiClient',
        },
      },
    },
  },
});
