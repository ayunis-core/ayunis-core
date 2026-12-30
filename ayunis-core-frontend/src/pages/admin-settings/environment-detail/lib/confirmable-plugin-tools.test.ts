import { describe, expect, it } from 'vitest';
import type { EnvironmentManifestDto } from '@ayunis/api-client';
import { confirmablePluginTools } from './confirmable-plugin-tools';

const manifest: EnvironmentManifestDto = {
  capabilities: { files: 'read-write', shell: true },
  tools: [
    { name: 'read' },
    { name: 'write' },
    { name: 'edit' },
    { name: 'bash' },
    { name: 'ris_search', title: 'Ratsinformationssystem durchsuchen' },
  ],
  instructions: null,
  skills: [],
  invalidItems: [],
  warnings: [],
};

describe('confirmablePluginTools', () => {
  it('offers only the plugin tools, since the file and shell tools are confirmed by category', () => {
    expect(
      confirmablePluginTools(manifest, []).map(({ name }) => name),
    ).toEqual(['ris_search']);
  });

  it('keeps a confirmed tool the environment no longer offers, marked unavailable, so its setting is not lost unseen', () => {
    expect(
      confirmablePluginTools(manifest, ['ris_search', 'removed_tool']),
    ).toEqual([
      expect.objectContaining({ name: 'ris_search', available: true }),
      { name: 'removed_tool', available: false },
    ]);
  });
});
