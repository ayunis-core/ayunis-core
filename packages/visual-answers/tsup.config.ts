import { defineConfig } from 'tsup';

// Only the model reference is built: the backend loads it, and it has no
// dependencies. The chat imports the parser's source.
export default defineConfig({
  entry: { reference: 'src/reference/index.ts' },
  format: ['esm', 'cjs'],
  dts: {
    // tsup's DTS worker injects baseUrl, which TypeScript 6 rejects.
    compilerOptions: { ignoreDeprecations: '6.0' },
  },
  clean: true,
  target: 'es2022',
});
