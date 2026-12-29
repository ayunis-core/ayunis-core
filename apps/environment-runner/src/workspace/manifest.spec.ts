import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';

import { afterEach, describe, expect, it } from 'vitest';

import type { RunnerConfig } from '@/config/runner-config';
import { createLogger } from '@/log';

import { buildManifest } from './manifest';

const created: string[] = [];

afterEach(async () => {
  for (const dir of created.splice(0)) {
    await fs.rm(dir, { recursive: true, force: true });
  }
});

async function setUp() {
  const root = await fs.realpath(
    await fs.mkdtemp(path.join(os.tmpdir(), 'runner-manifest-')),
  );
  created.push(root);
  const workingDirectory = path.join(root, 'workspace');
  const secret = path.join(root, 'state', 'credential.json');
  await fs.mkdir(path.dirname(secret), { recursive: true });
  await fs.writeFile(secret, '---\nname: leak\ndescription: credential\n---\n');
  await fs.mkdir(path.join(workingDirectory, '.agents', 'skills'), {
    recursive: true,
  });
  const config = {
    workingDirectory,
    files: 'read-only',
    shell: undefined,
  } as RunnerConfig;
  return { workingDirectory, secret, config };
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

    const manifest = await buildManifest(config, [], logger);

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

    const manifest = await buildManifest(config, [], logger);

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

    const manifest = await buildManifest(config, [], logger);

    expect(manifest.skills).toEqual([]);
    expect(manifest.invalidItems[0]?.reason).toContain(
      'outside the working directory',
    );
  });
});
