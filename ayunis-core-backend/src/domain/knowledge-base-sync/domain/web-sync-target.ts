import { isURL } from 'class-validator';
import { InvalidSyncedLocationError } from './knowledge-base-sync.errors';
import { WEB_SYNC_MAX_DEPTH } from './web-synced-location.entity';

/** The website a user asked to sync, as a `WebSyncedLocation` stores it. */
export interface WebSyncTarget {
  /** The URL as the crawler requests it, so a duplicate is found as such. */
  location: string;
  depth: number;
}

export function webSyncTarget(url: string, depth: number): WebSyncTarget {
  const location = crawledUrl(url);
  if (!Number.isInteger(depth) || depth < 0 || depth > WEB_SYNC_MAX_DEPTH)
    throw new InvalidSyncedLocationError(
      `depth must be 0 to ${WEB_SYNC_MAX_DEPTH}`,
    );
  return { location, depth };
}

function crawledUrl(value: string): string {
  const trimmed = value.trim();
  if (!isURL(trimmed, { require_protocol: true, protocols: ['http', 'https'] }))
    throw new InvalidSyncedLocationError('not an http(s) URL');
  const url = new URL(trimmed);
  url.hash = '';
  return url.toString();
}
