import fs from 'node:fs/promises';
import path from 'node:path';

import { describe, expect, it } from 'vitest';

import { tempDir, toolSet } from '../test-helpers';
import { createLocalCommandExecutor } from './local-command-executor';

// Switching users needs root. CI runs this file as root and sets the
// variable, so a missing privilege fails instead of skipping silently.
const canSwitchUser =
  process.getuid?.() === 0 || process.env.WORKSPACE_TOOLS_ROOT_TESTS === '1';

const NOBODY = 65_534;

describe.runIf(canSwitchUser)('commands as a different user', () => {
  it('runs a command as the configured user and group', async () => {
    const workspace = await tempDir();
    // The command user must be able to enter the root-owned test directory.
    // eslint-disable-next-line sonarjs/file-permissions
    await fs.chmod(workspace, 0o755);
    await fs.writeFile(path.join(workspace, 'credential'), 'secret', {
      mode: 0o600,
    });
    const { bash } = toolSet({
      workingDirectory: workspace,
      shell: {
        executor: createLocalCommandExecutor({
          user: { uid: NOBODY, gid: NOBODY },
        }),
      },
    });

    const identity = await bash.execute({ command: 'id -u; id -g; id -G' });
    const credential = await bash.execute({ command: 'cat credential' });

    expect(identity).toEqual({
      text: `${NOBODY}\n${NOBODY}\n${NOBODY}\n`,
      isError: false,
    });
    expect(credential.errorCode).toBe('exit_nonzero');
    expect(credential.text).toContain('Permission denied');
  });
});
