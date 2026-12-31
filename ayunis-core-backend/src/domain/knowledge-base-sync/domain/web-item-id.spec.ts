import { webItemId } from './web-item-id';

const withoutTls = (url: string) => url.replace('https:', 'http:');

describe('webItemId', () => {
  it.each([
    ['another scheme', withoutTls('https://musterstadt.de/rathaus?amt=1')],
    ['www.', 'https://www.musterstadt.de/rathaus?amt=1'],
    ['a trailing slash', 'https://musterstadt.de/rathaus/?amt=1'],
    ['a fragment', 'https://musterstadt.de/rathaus?amt=1#kontakt'],
  ])(
    'is the same for a URL that differs by %s, so its document is not removed',
    (_case, url) => {
      expect(webItemId(url)).toBe(
        webItemId('https://musterstadt.de/rathaus?amt=1'),
      );
    },
  );

  it.each([
    ['path', 'https://musterstadt.de/bauamt?amt=1'],
    ['query', 'https://musterstadt.de/rathaus?amt=2'],
    ['subdomain', 'https://service.musterstadt.de/rathaus?amt=1'],
  ])('tells pages with another %s apart', (_case, url) => {
    expect(webItemId(url)).not.toBe(
      webItemId('https://musterstadt.de/rathaus?amt=1'),
    );
  });
});
