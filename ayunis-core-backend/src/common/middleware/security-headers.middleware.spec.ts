import { createServer } from 'node:http';
import type { Request, Response } from 'express';
import { SecurityHeadersMiddleware } from './security-headers.middleware';

async function contentSecurityPolicy(): Promise<string | null> {
  const middleware = new SecurityHeadersMiddleware();
  const server = createServer((request, response) => {
    middleware.use(
      request as unknown as Request,
      response as unknown as Response,
      () => response.end(),
    );
  });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  try {
    const address = server.address();
    if (!address || typeof address === 'string') {
      throw new Error('Test server did not bind to a TCP port');
    }
    const response = await fetch(`http://127.0.0.1:${address.port}`);
    return response.headers.get('content-security-policy');
  } finally {
    await new Promise<void>((resolve, reject) =>
      server.close((error) => (error ? reject(error) : resolve())),
    );
  }
}

describe('SecurityHeadersMiddleware', () => {
  const originalTileUrl = process.env.VITE_MAP_BASEMAP_TILE_URL;
  const originalOpenPanelApiUrl = process.env.VITE_OPENPANEL_API_URL;
  const originalAppEnvironment = process.env.APP_ENVIRONMENT;
  const originalMarketplaceUrl = process.env.MARKETPLACE_SERVICE_URL;

  beforeEach(() => {
    delete process.env.VITE_OPENPANEL_API_URL;
    delete process.env.MARKETPLACE_SERVICE_URL;
  });

  afterEach(() => {
    restoreValue('VITE_MAP_BASEMAP_TILE_URL', originalTileUrl);
    restoreValue('VITE_OPENPANEL_API_URL', originalOpenPanelApiUrl);
    restoreValue('APP_ENVIRONMENT', originalAppEnvironment);
    restoreValue('MARKETPLACE_SERVICE_URL', originalMarketplaceUrl);
  });

  it('allows browser telemetry to reach the AppSignal collector', async () => {
    const policy = await contentSecurityPolicy();

    expect(policy).toContain('https://appsignal-endpoint.net');
  });

  it('allows browser analytics to reach the configured OpenPanel endpoint', async () => {
    process.env.VITE_OPENPANEL_API_URL = 'https://analytics.ayunis.de/api';

    const policy = await contentSecurityPolicy();

    expect(policy).toContain('https://analytics.ayunis.de');
  });

  it('does not allow OpenPanel when analytics is unset', async () => {
    process.env.APP_ENVIRONMENT = 'cloud';

    const policy = await contentSecurityPolicy();

    expect(policy).not.toContain('https://analytics.ayunis.de');
  });

  it('allows release-note Loom, Vimeo and Supercut videos to be embedded', async () => {
    const policy = await contentSecurityPolicy();

    expect(policy).toContain(
      "frame-src 'self' https://www.loom.com https://player.vimeo.com https://supercut.ai",
    );
  });

  it('allows the configured marketplace to be embedded on its Core page', async () => {
    process.env.MARKETPLACE_SERVICE_URL = 'https://marketplace.ayunis.com/';

    const policy = await contentSecurityPolicy();

    expect(policy).toContain(
      "frame-src 'self' https://www.loom.com https://player.vimeo.com https://supercut.ai https://marketplace.ayunis.com;",
    );
  });

  it('does not allow embedding a marketplace when none is configured', async () => {
    const policy = await contentSecurityPolicy();

    expect(policy).toContain(
      "frame-src 'self' https://www.loom.com https://player.vimeo.com https://supercut.ai;",
    );
  });

  it('does not allow embedding a marketplace URL with a non-web scheme', async () => {
    process.env.MARKETPLACE_SERVICE_URL = 'javascript:alert(1)';

    const policy = await contentSecurityPolicy();

    expect(policy).toContain(
      "frame-src 'self' https://www.loom.com https://player.vimeo.com https://supercut.ai;",
    );
  });

  it('allows the default basemap origin for map tile requests', async () => {
    delete process.env.VITE_MAP_BASEMAP_TILE_URL;

    const policy = await contentSecurityPolicy();

    expect(policy).toContain(
      "img-src 'self' data: blob: https://tile.openstreetmap.org",
    );
    expect(policy).toContain(
      "connect-src 'self' https://appsignal-endpoint.net https://tile.openstreetmap.org",
    );
  });

  it('allows the configured basemap origin for map tile requests', async () => {
    process.env.VITE_MAP_BASEMAP_TILE_URL =
      'https://maps.example.org/tiles/{z}/{x}/{y}.png';

    const policy = await contentSecurityPolicy();

    expect(policy).toContain('https://maps.example.org');
    expect(policy).not.toContain('https://tile.openstreetmap.org');
  });
});

function restoreValue(key: string, value: string | undefined): void {
  if (value === undefined) {
    delete process.env[key];
    return;
  }
  process.env[key] = value;
}
