/** @jest-config-loader ts-node */
// ts-node compiles this config as CommonJS, like the rest of the backend, so
// __dirname is defined; Node's own TypeScript loader would run it as ESM.
import { readFileSync } from 'node:fs';
import path from 'node:path';
import type { Config } from 'jest';

const { jest: base } = JSON.parse(
  readFileSync(path.join(__dirname, '../package.json'), 'utf8'),
) as { jest: Config };

const config: Config = {
  ...base,
  rootDir: path.join(__dirname, '../src'),
  testRegex: 'subscription-sync-lifecycle.e2e-spec.ts$',
  // Record decorators must use the production compiler's type metadata;
  // isolated transpilation emits Object for imported UUID aliases.
  transform: {
    '^.+\\.ts$': [
      'ts-jest',
      { isolatedModules: false, diagnostics: { ignoreCodes: [151002] } },
    ],
  },
};

export default config;
