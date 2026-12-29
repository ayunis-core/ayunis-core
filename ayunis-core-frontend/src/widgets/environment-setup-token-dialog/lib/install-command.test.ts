import { describe, expect, it } from 'vitest';
import { buildInstallCommand, resolveApiUrl } from './install-command';

describe('resolveApiUrl', () => {
  it('turns the relative API path of a production build into an address the runner can reach', () => {
    expect(resolveApiUrl('/api', 'https://ki.stadt.de')).toBe(
      'https://ki.stadt.de/api',
    );
  });

  it('keeps an absolute development API address', () => {
    expect(
      resolveApiUrl('http://localhost:3000/api/', 'http://localhost:3001'),
    ).toBe('http://localhost:3000/api');
  });
});

describe('buildInstallCommand', () => {
  it('names container and state volume after the environment, so two environments on one host keep separate credentials', () => {
    const command = (environmentId: string) =>
      buildInstallCommand({
        apiUrl: 'https://ki.stadt.de/api',
        environmentId,
        setupToken: 'token',
      });

    expect(command('11111111-aaaa')).toContain(
      '-v ayunis-environment-11111111:/var/lib/environment-runner',
    );
    expect(command('22222222-bbbb')).toContain(
      '-v ayunis-environment-22222222:/var/lib/environment-runner',
    );
  });
});
