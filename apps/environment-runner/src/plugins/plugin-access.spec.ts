/* eslint-disable sonarjs/file-permissions -- the tests set the permissions the check reads */
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';

import { afterEach, describe, expect, it } from 'vitest';

import { type MountEntry, parseMountInfo } from '@/security/mount-info';

import { commandAccessProblem } from './plugin-access';

const NOBODY = { uid: 65_534, gid: 65_534 };
const created: string[] = [];

afterEach(async () => {
  for (const dir of created.splice(0)) {
    await fs.rm(dir, { recursive: true, force: true });
  }
});

/**
 * A plugin below a fresh base directory. Everything above the base counts as
 * a read-only mount, so the test doesn't depend on the host's /tmp.
 */
async function setUp() {
  const base = await fs.realpath(
    await fs.mkdtemp(path.join(os.tmpdir(), 'plugin-access-')),
  );
  created.push(base);
  const root = path.join(base, 'plugins', 'council');
  await fs.mkdir(path.join(root, 'bin'), { recursive: true, mode: 0o755 });
  await fs.chmod(path.join(base, 'plugins'), 0o755);
  await fs.chmod(root, 0o755);
  await fs.writeFile(path.join(root, 'bin', 'server'), '#!/bin/sh\n', {
    mode: 0o755,
  });
  const mounts: MountEntry[] = [
    { mountPoint: '/', readOnly: true },
    { mountPoint: base, readOnly: false },
  ];
  return { base, root, mounts };
}

describe('plugins the command user could change', () => {
  it('accepts a plugin that belongs to someone else and is writable only for its owner', async () => {
    const { root, mounts } = await setUp();

    expect(await commandAccessProblem(root, NOBODY, mounts)).toBeUndefined();
  });

  it.each([
    ['writable for everyone', 0o777],
    // With a POSIX ACL the group bits are the mask any named grant needs.
    ['writable for a group', 0o775],
  ])('refuses a plugin with a file %s', async (_case, mode) => {
    const { root, mounts } = await setUp();
    const server = path.join(root, 'bin', 'server');
    await fs.chmod(server, mode);

    expect(await commandAccessProblem(root, NOBODY, mounts)).toContain(
      `can change ${server}`,
    );
  });

  it('refuses a plugin the command user owns, since it could make it writable', async () => {
    const { base, root, mounts } = await setUp();
    const owner = { uid: process.getuid!(), gid: NOBODY.gid };

    expect(await commandAccessProblem(root, owner, mounts)).toContain(
      `can change ${base}`,
    );
  });

  it('refuses a plugin below a directory the command user can change', async () => {
    const { base, root, mounts } = await setUp();
    await fs.chmod(path.join(base, 'plugins'), 0o777);

    expect(await commandAccessProblem(root, NOBODY, mounts)).toContain(
      `can change ${path.join(base, 'plugins')}`,
    );
  });

  it('follows links to files outside the plugin', async () => {
    const { base, root, mounts } = await setUp();
    const shared = path.join(base, 'shared');
    await fs.mkdir(shared, { mode: 0o755 });
    await fs.writeFile(path.join(shared, 'lib.js'), '');
    await fs.chmod(path.join(shared, 'lib.js'), 0o666);
    await fs.symlink(shared, path.join(root, 'lib'));

    expect(await commandAccessProblem(root, NOBODY, mounts)).toContain(
      `can change ${path.join(shared, 'lib.js')}`,
    );
  });

  it('walks a directory it already checked as one above the plugin when a link leads into it', async () => {
    const { base, root, mounts } = await setUp();
    const sibling = path.join(base, 'plugins', 'tools.js');
    await fs.writeFile(sibling, '');
    await fs.chmod(sibling, 0o666);
    await fs.symlink(path.join(base, 'plugins'), path.join(root, 'up'));

    expect(await commandAccessProblem(root, NOBODY, mounts)).toContain(
      `can change ${sibling}`,
    );
  });

  it('accepts writable files on a read-only mount', async () => {
    const { root } = await setUp();
    await fs.chmod(path.join(root, 'bin', 'server'), 0o777);

    expect(
      await commandAccessProblem(root, NOBODY, [
        { mountPoint: '/', readOnly: true },
      ]),
    ).toBeUndefined();
  });

  // For example the working directory /srv mounted read-write and its
  // plugins directory /srv/plugins mounted read-only on top.
  it('refuses writable files on a read-only mount whose files are also mounted writable', async () => {
    const { root } = await setUp();
    await fs.chmod(path.join(root, 'bin', 'server'), 0o777);
    const mounts = parseMountInfo(
      [
        '600 500 0:50 /srv/plugins / ro,relatime - ext4 /dev/sda1 rw',
        '610 600 0:50 /srv /workspace rw,relatime - ext4 /dev/sda1 rw',
      ].join('\n'),
    );

    expect(await commandAccessProblem(root, NOBODY, mounts)).toContain(
      'can change',
    );
  });
});
