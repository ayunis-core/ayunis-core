import type { Plugin } from 'vite';
import { resolve } from 'node:path';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { defineConfig } from 'vitest/config';

const appNames = ['outlook', 'excel', 'word'] as const;

export default defineConfig(({ mode }) => {
  const app = appNames.find((name) => name === mode);
  if (!app && mode !== 'test') throw new Error(`Unknown embedded app: ${mode}`);
  const selected = app ?? 'outlook';
  const pages = [
    'src/shared/office/office-pane.html',
    'src/shared/office/sign-in-dialog.html',
    ...(selected === 'outlook' ? ['src/apps/outlook/outlook-events.html'] : []),
  ];
  return {
    base: `/${selected}/`,
    publicDir: `src/apps/${selected}/public`,
    plugins: [react(), tailwindcss(), officePageUrls()],
    resolve: {
      alias: {
        '@': resolve(import.meta.dirname, 'src'),
        '@selected-office': resolve(
          import.meta.dirname,
          `src/apps/${selected}/office.ts`,
        ),
        '@selected-app': resolve(
          import.meta.dirname,
          `src/apps/${selected}/index.tsx`,
        ),
      },
    },
    build: {
      outDir: `dist/${selected}`,
      sourcemap: 'hidden',
      rolldownOptions: {
        input: pages.map((page) => resolve(import.meta.dirname, page)),
      },
    },
    test: {
      globals: true,
      environment: 'jsdom',
      setupFiles: ['./src/test-setup.ts'],
      execArgv: ['--no-experimental-webstorage'],
    },
  };
});

function officePageUrls(): Plugin {
  const outputs: Record<string, string> = {
    'office-pane.html': 'taskpane.html',
    'sign-in-dialog.html': 'dialog.html',
    'outlook-events.html': 'events.html',
  };
  return {
    name: 'office-page-urls',
    enforce: 'post',
    generateBundle(_options, bundle) {
      for (const [key, output] of Object.entries(bundle)) {
        const name = outputs[key.split('/').at(-1) ?? ''];
        if (!name) continue;
        if (output.type !== 'asset') continue;
        this.emitFile({
          type: 'asset',
          fileName: name,
          source: output.source,
        });
        delete bundle[key];
      }
    },
  };
}
