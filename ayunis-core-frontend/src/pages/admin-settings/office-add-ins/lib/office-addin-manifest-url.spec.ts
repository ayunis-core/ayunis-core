import { describe, expect, it } from 'vitest';
import { officeAddinManifestUrl } from './office-addin-manifest-url';

describe('officeAddinManifestUrl', () => {
  it.each(['outlook', 'excel', 'word'] as const)(
    'builds the %s endpoint from an absolute development API URL',
    (host) => {
      expect(
        officeAddinManifestUrl(
          host,
          'http://localhost:3010/api',
          'http://localhost:3000',
        ),
      ).toBe(`http://localhost:3010/api/office-addins/${host}/manifest.xml`);
    },
  );

  it.each(['outlook', 'excel', 'word'] as const)(
    'resolves the %s production API path against the current deployment',
    (host) => {
      expect(
        officeAddinManifestUrl(host, '/api', 'https://ayunis.example.de'),
      ).toBe(
        `https://ayunis.example.de/api/office-addins/${host}/manifest.xml`,
      );
    },
  );
});
