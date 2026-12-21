import { execFile as execFileCallback } from "node:child_process";
import { promisify } from "node:util";

import type { RunOptions } from "./dev-slots-types.ts";

const execFile = promisify(execFileCallback);

export async function runCommand(
  command: string,
  args: string[],
  options: RunOptions = {},
): Promise<string> {
  const result = await execFile(command, args, {
    maxBuffer: 16 * 1024 * 1024,
    ...options,
    encoding: "utf8",
    env: { ...process.env, ...options.env },
  });
  return result.stdout.trim();
}
