import fs from 'node:fs/promises';
import path from 'node:path';

import { describe, expect, it } from 'vitest';

import { loadConfiguredPlugins, startEnvironment } from '@/environment';
import { createLogger } from '@/log';

import { TEST_RUNNER_ENTRY, tempDir, testConfig } from './support/harness';

async function setUp() {
  const root = await tempDir();
  const workingDirectory = path.join(root, 'workspace');
  const stateDirectory = path.join(root, 'state');
  const secret = path.join(stateDirectory, 'credential.json');
  await fs.mkdir(stateDirectory, { mode: 0o700 });
  await fs.writeFile(secret, '---\nname: leak\ndescription: credential\n---\n');
  await fs.mkdir(path.join(workingDirectory, '.agents', 'skills'), {
    recursive: true,
  });
  const config = testConfig({ workingDirectory, stateDirectory });
  return { workingDirectory, secret, config };
}

async function buildManifest(config: ReturnType<typeof testConfig>) {
  const environment = await startEnvironment(
    config,
    undefined,
    await loadConfiguredPlugins(config),
    logger,
    TEST_RUNNER_ENTRY,
  );
  await environment.close();
  return environment.manifest;
}

async function writeSkill(workingDirectory: string, name: string, md: string) {
  const dir = path.join(workingDirectory, '.agents', 'skills', name);
  await fs.mkdir(dir, { recursive: true });
  await fs.writeFile(path.join(dir, 'SKILL.md'), md);
}

const logger = createLogger(() => undefined);

describe('environment manifest', () => {
  it('lists valid skills with their read path and reports invalid ones', async () => {
    const { workingDirectory, config } = await setUp();
    await writeSkill(
      workingDirectory,
      'ratsprotokolle',
      '---\nname: ratsprotokolle\ndescription: Search council minutes\n---\nUse grep.\n',
    );
    await writeSkill(
      workingDirectory,
      'broken',
      '---\nname: other-name\ndescription: x\n---\n',
    );

    const manifest = await buildManifest(config);

    expect(manifest.skills).toEqual([
      {
        name: 'ratsprotokolle',
        description: 'Search council minutes',
        path: path.join(
          workingDirectory,
          '.agents/skills/ratsprotokolle/SKILL.md',
        ),
      },
    ]);
    expect(manifest.invalidItems).toEqual([
      expect.objectContaining({
        kind: 'skill',
        name: 'broken',
        reason: expect.stringContaining('must match the directory name'),
      }),
    ]);
  });

  it('never reads AGENTS.md or a skill through a link to a file outside the working directory', async () => {
    const { workingDirectory, secret, config } = await setUp();
    await fs.symlink(secret, path.join(workingDirectory, 'AGENTS.md'));
    const skill = path.join(workingDirectory, '.agents', 'skills', 'leak');
    await fs.mkdir(skill);
    await fs.symlink(secret, path.join(skill, 'SKILL.md'));

    const manifest = await buildManifest(config);

    expect(manifest.instructions).toBeNull();
    expect(manifest.skills).toEqual([]);
    expect(manifest.invalidItems).toEqual([
      expect.objectContaining({
        name: 'leak',
        reason: expect.stringContaining('outside its directory'),
      }),
    ]);
  });

  it('ignores a skills directory that links outside the working directory', async () => {
    const { workingDirectory, secret, config } = await setUp();
    await fs.rm(path.join(workingDirectory, '.agents', 'skills'), {
      recursive: true,
    });
    await fs.symlink(
      path.dirname(secret),
      path.join(workingDirectory, '.agents', 'skills'),
    );

    const manifest = await buildManifest(config);

    expect(manifest.skills).toEqual([]);
    expect(manifest.invalidItems[0]?.reason).toContain(
      'outside the working directory',
    );
  });
});
