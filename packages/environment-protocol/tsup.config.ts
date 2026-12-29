import { defineConfig } from 'tsup';

export default defineConfig({
  entry: ['src/index.ts', 'src/mcp-client/index.ts', 'src/mcp-server/index.ts'],
  format: ['esm', 'cjs'],
  dts: {
    compilerOptions: { ignoreDeprecations: '6.0' },
  },
  sourcemap: true,
  clean: true,
  // Entry points share one copy of their common modules in CommonJS too, so
  // `instanceof SessionEndedError` holds across `.`, `./mcp-client` and
  // `./mcp-server`.
  splitting: true,
  target: 'es2023',
});
