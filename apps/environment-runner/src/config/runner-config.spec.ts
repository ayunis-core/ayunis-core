import { describe, expect, it } from 'vitest';

import { FatalError } from '@/fatal-error';

import { parseConfigFile } from './runner-config';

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
