import path from "node:path";

import { runCommand } from "./dev-slots-command.ts";
import type {
  InspectUnmanagedListenersOptions,
  ListenerDiagnostic,
  ProcessOwner,
  RunCommand,
  UnmanagedListener,
  WorktreeLocation,
} from "./dev-slots-types.ts";

export function parseUnmanagedListeners(detail: string): UnmanagedListener[] {
  const listeners: UnmanagedListener[] = [];
  for (const line of detail.split("\n")) {
    const match = line.match(
      /^\s*(Backend|Frontend):.*port\s+(\d+).*unmanaged PID\s+([\d\s,]+)/i,
    );
    const [, service, port, pids] = match ?? [];
    if (!service || !port || !pids) continue;
    for (const pid of pids.match(/\d+/g) ?? []) {
      listeners.push({
        service:
          service.charAt(0).toUpperCase() + service.slice(1).toLowerCase(),
        port: Number(port),
        pid: Number(pid),
      });
    }
  }
  return listeners;
}

export function classifyProcessOwner(
  cwd: string,
  worktrees: WorktreeLocation[],
): ProcessOwner {
  if (cwd.includes("/.git/wt/trash/")) {
    return {
      kind: "orphan",
      label: "Trashed orphan",
      worktree: null,
      branch: null,
    };
  }
  if (cwd.includes(" (deleted)")) {
    return {
      kind: "orphan",
      label: "Deleted-directory orphan",
      worktree: null,
      branch: null,
    };
  }
  const owner = [...worktrees]
    .sort((left, right) => right.path.length - left.path.length)
    .find(
      (worktree) =>
        cwd === worktree.path || cwd.startsWith(`${worktree.path}${path.sep}`),
    );
  if (owner) {
    return {
      kind: "active-worktree",
      label: "Active worktree",
      worktree: owner.path,
      branch: owner.branch,
    };
  }
  return {
    kind: "unknown",
    label: "Unknown owner",
    worktree: null,
    branch: null,
  };
}

function ownerRecommendation(
  owner: ProcessOwner,
  claimWorktree: string | null,
): string {
  if (owner.worktree === claimWorktree) {
    return "This process is inside the checkout but is not tracked; inspect it manually.";
  }
  if (owner.kind === "active-worktree")
    return "Stop this slot from the owning worktree.";
  if (owner.kind === "orphan")
    return "This process is eligible for guarded orphan cleanup.";
  return "Inspect this process manually before taking action.";
}

async function inspectProcess(
  listener: UnmanagedListener,
  worktrees: WorktreeLocation[],
  claimWorktree: string | null,
  run: RunCommand,
): Promise<ListenerDiagnostic> {
  const read = async (command: string, args: string[]) => {
    try {
      return await run(command, args);
    } catch {
      return "";
    }
  };
  const [command, lsofOutput] = await Promise.all([
    read("ps", ["-o", "command=", "-p", String(listener.pid)]),
    read("lsof", ["-a", "-p", String(listener.pid), "-d", "cwd", "-Fn"]),
  ]);
  const cwd =
    lsofOutput
      .split("\n")
      .find((line) => line.startsWith("n"))
      ?.slice(1) ?? "";
  const owner = classifyProcessOwner(cwd, worktrees);
  return {
    ...listener,
    command: command || "Process exited or command unavailable",
    cwd: cwd || "Working directory unavailable",
    owner,
    recommendation: ownerRecommendation(owner, claimWorktree),
  };
}

export async function inspectUnmanagedListeners({
  detail,
  worktrees,
  claimWorktree = null,
  run = runCommand,
}: InspectUnmanagedListenersOptions): Promise<ListenerDiagnostic[]> {
  return Promise.all(
    parseUnmanagedListeners(detail).map((listener) =>
      inspectProcess(listener, worktrees, claimWorktree, run),
    ),
  );
}
