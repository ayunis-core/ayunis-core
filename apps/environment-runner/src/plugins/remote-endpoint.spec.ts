/* eslint-disable sonarjs/no-clear-text-protocols -- the tests prove that clear-text URLs are refused */
import { describe, expect, it } from 'vitest';

import { validateHeaders, validateRemoteUrl } from './remote-endpoint';

describe('remote MCP server endpoints', () => {
  it.each([
    'https://ris.rathaus.local/mcp',
    'http://localhost:8080/mcp',
    'http://127.0.0.2:8080/mcp',
    'http://[::1]:8080/mcp',
  ])('accepts %s', (url) => {
    expect(validateRemoteUrl(url).href).toBe(new URL(url).href);
  });

  it.each([
    ['plain HTTP to another host', 'http://ris.rathaus.local/mcp', 'https'],
    ['plain HTTP to a private address', 'http://10.0.0.5/mcp', 'https'],
    [
      'a host merely named like localhost',
      'http://localhost.evil.example/mcp',
      'https',
    ],
    [
      'user information',
      'https://user:pw@ris.rathaus.local/mcp',
      'user information',
    ],
    ['a fragment', 'https://ris.rathaus.local/mcp#x', 'fragment'],
    ['another scheme', 'ftp://ris.rathaus.local/mcp', 'https'],
    ['a relative URL', '/mcp', 'absolute'],
  ])('refuses %s', (_case, url, reason) => {
    expect(() => validateRemoteUrl(url)).toThrow(reason);
  });

  it('keeps literal headers but leaves out those the MCP client sets', () => {
    expect(
      validateHeaders({ 'X-Tenant': 'rathaus', 'MCP-Session-Id': 'forged' }),
    ).toEqual({ 'X-Tenant': 'rathaus' });
  });

  it.each([
    ['the same name in different case', { 'X-Tenant': 'a', 'x-tenant': 'b' }],
    ['an invalid name', { 'X Tenant': 'a' }],
    ['a line break in a value', { 'X-Tenant': 'a\r\nX-Injected: b' }],
  ])('refuses headers with %s', (_case, headers) => {
    expect(() => validateHeaders(headers)).toThrow('"headers"');
  });
});
