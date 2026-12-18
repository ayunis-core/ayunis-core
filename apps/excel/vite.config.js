import { resolve } from 'node:path';
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

export default defineConfig({
  base: '/excel/',
  plugins: [react(), tailwindcss()],
  resolve: { alias: { '@': resolve(import.meta.dirname, 'src'), '@embedded-api': resolve(import.meta.dirname, '../../embedded-apps/src/shared/api') } },
  build: {
    sourcemap: 'hidden',
    rolldownOptions: {
      input: ['taskpane.html', 'dialog.html'].map((page) =>
        resolve(import.meta.dirname, page),
      ),
    },
  },
  test: {
    globals: true,
    environment: 'jsdom',
    setupFiles: ['./src/test-setup.ts'],
    execArgv: ['--no-experimental-webstorage'],
  },
});
