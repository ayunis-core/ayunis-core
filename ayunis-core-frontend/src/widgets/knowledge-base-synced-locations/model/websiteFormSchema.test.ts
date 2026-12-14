import { describe, expect, it } from 'vitest';
import { websiteFormSchema } from './websiteFormSchema';

const schema = websiteFormSchema((key) => key);
const parseUrl = (url: string) => schema.safeParse({ url, maxDepth: 0 });

describe('websiteFormSchema', () => {
  it.each([
    ['ayunis.com', 'https://ayunis.com'],
    [' www.ayunis.com/rathaus ', 'https://www.ayunis.com/rathaus'],
    ['ayunis.com/?next=https://x.de', 'https://ayunis.com/?next=https://x.de'],
    ['ayunis.com:8080', 'https://ayunis.com:8080'],
  ])('submits the bare domain %j as https', (input, expected) => {
    expect(parseUrl(input).data?.url).toBe(expected);
  });

  it.each([
    // eslint-disable-next-line sonarjs/no-clear-text-protocols -- an http-only site must stay http
    'http://ayunis.com',
    'HTTPS://ayunis.com',
  ])('keeps the protocol the user typed in %j', (input) => {
    expect(parseUrl(input).data?.url).toBe(input);
  });

  it.each([
    // eslint-disable-next-line sonarjs/no-clear-text-protocols -- the non-web protocol is the rejected input
    'ftp://ayunis.com',
    'mailto:info@ayunis.com',
    'ayunis com',
  ])('rejects %j as not a website URL', (input) => {
    expect(parseUrl(input).error?.issues[0]?.message).toBe(
      'detail.syncedLocations.website.validation.url.isUrl',
    );
  });
});
