import { execFile } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { promisify } from 'node:util';

import { onCleanup, tempDir } from './harness';

const execFileAsync = promisify(execFile);

export async function docker(...args: string[]): Promise<string> {
  const { stdout } = await execFileAsync('docker', args, {
    maxBuffer: 16 * 1024 * 1024,
  });
  return stdout;
}

export interface ContainerOptions {
  readonly env: Readonly<Record<string, string>>;
  /** Copied into the container before it starts, keyed by container path. */
  readonly files?: Readonly<Record<string, string>>;
  /**
   * Local directories copied into the container before it starts, keyed by
   * container path; its parent must exist. Owned by root, modes kept.
   */
  readonly directories?: Readonly<Record<string, string>>;
  readonly dockerArgs?: readonly string[];
}

/**
 * Creates and starts a container of `image`; it is removed after the test.
 * Files are copied in instead of bind-mounted, so the test also works where
 * the Docker daemon runs in a VM that can't see the test's directories.
 */
export async function startContainer(
  image: string,
  options: ContainerOptions,
): Promise<string> {
  const name = `environment-runner-image-test-${randomBytes(4).toString('hex')}`;
  const envArgs = Object.entries(options.env).flatMap(([key, value]) => [
    '-e',
    `${key}=${value}`,
  ]);
  await docker(
    'create',
    '--name',
    name,
    '--add-host=host.docker.internal:host-gateway',
    ...envArgs,
    ...(options.dockerArgs ?? []),
    image,
  );
  onCleanup(async () => {
    await docker('rm', '--force', name).catch(() => undefined);
  });
  const staging = await tempDir(0o755);
  for (const [target, content] of Object.entries(options.files ?? {})) {
    const source = path.join(staging, path.basename(target));
    await fs.writeFile(source, content, { mode: 0o644 });
    await docker('cp', source, `${name}:${target}`);
  }
  for (const [target, source] of Object.entries(options.directories ?? {})) {
    await docker('cp', source, `${name}:${target}`);
  }
  await docker('start', name);
  return name;
}

export async function exitCode(name: string): Promise<number> {
  return Number((await docker('wait', name)).trim());
}

export async function logs(name: string): Promise<string> {
  // `docker logs` writes the container's stdout to its own stdout.
  return docker('logs', name);
}
