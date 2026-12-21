import { defineConfig } from 'tsup';

// The model reference has no dependencies, so the backend can load it
// without the browser runtime. Vite builds the runtime into the same dist/,
// and the backend build runs only this, so it never removes the runtime file
// a running frontend dev server serves.
export default defineConfig({
  entry: { reference: 'src/reference/index.ts' },
  format: ['esm', 'cjs'],
  dts: {
    // tsup's DTS worker injects baseUrl, which TypeScript 6 rejects.
    compilerOptions: { ignoreDeprecations: '6.0' },
  },
  clean: false,
  target: 'es2022',
});
