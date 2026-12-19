import { defineConfig } from 'vite';

// The bundle always ships React's production build, which has no jsxDEV, so
// the JSX transform and package export conditions must not follow a
// NODE_ENV=development shell. Vite reads NODE_ENV after loading this file.
process.env.NODE_ENV = 'production';

// One self-contained classic script: the sandbox has an opaque origin, so it
// cannot load module chunks from the app without CORS.
export default defineConfig({
  define: { 'process.env.NODE_ENV': JSON.stringify('production') },
  build: {
    lib: {
      entry: 'src/runtime.ts',
      formats: ['iife'],
      name: 'AyunisArtifactSandbox',
      fileName: () => 'artifact-sandbox.js',
    },
    target: 'es2022',
  },
});
