import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';

import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { FatalError } from '@/fatal-error';

import { loadRunnerConfig, parseConfigFile } from './runner-config';

describe('host configuration file', () => {
  it('defaults to read-only files and no shell', () => {
    const config = parseConfigFile('', 'config.yaml');

    expect(config.files).toBe('read-only');
    expect(config.shell.enabled).toBe(false);
  });

  it.each(['AYUNIS_SETUP_TOKEN', 'HTTPS_PROXY', 'https_proxy', 'NODE_OPTIONS'])(
    'refuses to pass the runner variable %s on to commands',
    (name) => {
      const yaml = `shell:\n  enabled: true\n  environment:\n    inherit: [LANG, ${name}]\n`;

      expect(() => parseConfigFile(yaml, 'config.yaml')).toThrow(
        /never passed on to commands/,
      );
    },
  );

  it('rejects unknown keys so a misspelled limit is not silently ignored', () => {
    const yaml = 'shell:\n  enabled: true\n  forbidenCommands: ["rm"]\n';

    expect(() => parseConfigFile(yaml, 'config.yaml')).toThrow(FatalError);
  });
});

describe('Ayunis API URL', () => {
  let directory: string;
  let configPath: string;

  beforeAll(async () => {
    directory = await fs.mkdtemp(path.join(os.tmpdir(), 'runner-config-'));
    configPath = path.join(directory, 'config.yaml');
    await fs.writeFile(configPath, '');
  });

  afterAll(async () => {
    await fs.rm(directory, { recursive: true, force: true });
  });

  it.each([undefined, ''])(
    'defaults to the Ayunis cloud when AYUNIS_API_URL is %j',
    async (value) => {
      const config = await loadRunnerConfig({
        AYUNIS_API_URL: value,
        ENVIRONMENT_RUNNER_CONFIG: configPath,
      });

      expect(config.apiUrl).toBe('https://core.ayunis.com/api');
    },
  );

  it('uses the configured URL when AYUNIS_API_URL is set', async () => {
    const config = await loadRunnerConfig({
      AYUNIS_API_URL: 'https://ayunis.example.org/api/',
      ENVIRONMENT_RUNNER_CONFIG: configPath,
    });

    expect(config.apiUrl).toBe('https://ayunis.example.org/api');
  });

  it('still validates a configured URL', async () => {
    await expect(
      loadRunnerConfig({
        AYUNIS_API_URL: 'https://user:secret@ayunis.example.org/api',
        ENVIRONMENT_RUNNER_CONFIG: configPath,
      }),
    ).rejects.toThrow(/must not contain credentials/);
  });
});
