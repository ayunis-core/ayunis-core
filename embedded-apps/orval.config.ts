import { resolve } from 'node:path';
import { defineConfig } from 'orval';

export default defineConfig({
  api: {
    input: {
      target: resolve(import.meta.dirname, '../openapi/embedded.openapi.json'),
    },
    output: {
      target: resolve(
        import.meta.dirname,
        'src/shared/api/generated/ayunisCoreAPI.ts',
      ),
      client: 'react-query',
      httpClient: 'axios',
      mode: 'split',
      clean: true,
      override: {
        mutator: {
          path: resolve(import.meta.dirname, 'src/shared/api/request.ts'),
          name: 'customAxiosInstance',
        },
      },
    },
  },
});
