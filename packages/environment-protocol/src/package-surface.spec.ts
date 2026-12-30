import { readFile } from 'node:fs/promises';

import { describe, expect, it } from 'vitest';

interface PackageManifest {
  exports: Record<string, unknown>;
  dependencies: Record<string, string>;
  peerDependencies: Record<string, string>;
}

const readManifest = async () =>
  JSON.parse(
    await readFile(new URL('../package.json', import.meta.url), 'utf8'),
  ) as PackageManifest;

describe('package surface', () => {
  it('ships separate entry points so Core and the runner each load only their MCP SDK side', async () => {
    const manifest = await readManifest();

    expect(Object.keys(manifest.exports)).toEqual([
      '.',
      './mcp-client',
      './mcp-server',
    ]);
    expect(Object.keys(manifest.peerDependencies)).toEqual([
      '@modelcontextprotocol/client',
      '@modelcontextprotocol/server',
    ]);
  });

  it('depends on nothing but zod at runtime, so it stays free of NestJS, the backend and HTTP servers', async () => {
    const manifest = await readManifest();

    expect(Object.keys(manifest.dependencies)).toEqual(['zod']);
  });

  it('keeps the MCP transports out of the contract entry point', async () => {
    const contract = await import('./index');

    expect(Object.keys(contract)).not.toContain('LongPollClientTransport');
    expect(Object.keys(contract)).not.toContain('LongPollServerTransport');
  });
});
