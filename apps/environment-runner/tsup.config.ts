import { readFileSync } from 'node:fs';

import { defineConfig } from 'tsup';

const { version } = JSON.parse(
  readFileSync(new URL('./package.json', import.meta.url), 'utf8'),
) as { version: string };
// The image build passes the commit, so Ayunis can tell runner builds apart.
const revision = process.env.APP_REVISION?.slice(0, 12);

export default defineConfig({
  entry: { main: 'src/main.ts' },
  // One self-contained file: the image needs no node_modules.
  format: ['cjs'],
  noExternal: [/.*/],
  platform: 'node',
  target: 'node22',
  sourcemap: true,
  clean: true,
  define: {
    __RUNNER_VERSION__: JSON.stringify(
      revision ? `${version}+${revision}` : version,
    ),
  },
});
