import { Injectable, NestMiddleware, Logger } from '@nestjs/common';
import { Request, Response, NextFunction } from 'express';
import helmet from 'helmet';

const DEFAULT_BASEMAP_TILE_URL =
  'https://tile.openstreetmap.org/{z}/{x}/{y}.png';

@Injectable()
export class SecurityHeadersMiddleware implements NestMiddleware {
  private readonly logger = new Logger(SecurityHeadersMiddleware.name);

  private helmetMiddleware = helmet({
    crossOriginEmbedderPolicy: false,
    ...(process.env.NODE_ENV !== 'production' && {
      crossOriginResourcePolicy: {
        policy: 'cross-origin',
      },
    }),
    contentSecurityPolicy: {
      directives: {
        ...helmet.contentSecurityPolicy.getDefaultDirectives(),
        'script-src': ["'self'", "'unsafe-inline'"],
        'style-src': ["'self'", "'unsafe-inline'"],
        'img-src': ["'self'", 'data:', 'blob:', basemapOrigin()],
        'frame-src': [
          "'self'",
          'https://www.loom.com',
          'https://player.vimeo.com',
          'https://supercut.ai',
          ...marketplaceOrigins(),
        ],
        'connect-src': [
          "'self'",
          'https://appsignal-endpoint.net',
          basemapOrigin(),
          ...openPanelOrigins(),
        ],
      },
    },
  });

  constructor() {
    this.logger.log(
      'Security headers middleware initialized with cookie-friendly settings',
    );
  }

  use(req: Request, res: Response, next: NextFunction): void {
    this.helmetMiddleware(req, res, next);
  }
}

function basemapOrigin(): string {
  const tileUrl =
    process.env.VITE_MAP_BASEMAP_TILE_URL?.trim() || DEFAULT_BASEMAP_TILE_URL;
  try {
    return new URL(tileUrl).origin;
  } catch {
    return new URL(DEFAULT_BASEMAP_TILE_URL).origin;
  }
}

// The marketplace page embeds the configured marketplace; only an http(s)
// origin is allowed, matching what the marketplace config accepts.
function marketplaceOrigins(): string[] {
  const serviceUrl = process.env.MARKETPLACE_SERVICE_URL?.trim();
  if (!serviceUrl) return [];

  try {
    const url = new URL(serviceUrl);
    return url.protocol === 'http:' || url.protocol === 'https:'
      ? [url.origin]
      : [];
  } catch {
    return [];
  }
}

function openPanelOrigins(): string[] {
  const apiUrl = process.env.VITE_OPENPANEL_API_URL?.trim();
  if (!apiUrl) return [];

  try {
    return [new URL(apiUrl).origin];
  } catch {
    return [];
  }
}
