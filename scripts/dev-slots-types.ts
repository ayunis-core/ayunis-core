import type { RemovalProtection } from "./dev-slots-worktree.ts";

export interface Worktree {
  path: string;
  head: string;
  branch: string;
  detached: boolean;
  prunable: boolean;
}

export type WorktreeLocation = Pick<Worktree, "path" | "branch">;

export type StatusSummary = "running" | "stopped" | "attention";

export interface WorktreeStatus {
  summary: StatusSummary;
  detail: string;
}

export interface UnmanagedListener {
  service: string;
  port: number;
  pid: number;
}

export type ProcessOwnerKind = "orphan" | "active-worktree" | "unknown";

export interface ProcessOwner {
  kind: ProcessOwnerKind;
  label: string;
  worktree: string | null;
  branch: string | null;
}

export interface ListenerDiagnostic extends UnmanagedListener {
  command: string;
  cwd: string;
  owner: ProcessOwner;
  recommendation: string;
}

export interface RunOptions {
  cwd?: string;
  env?: NodeJS.ProcessEnv;
}

export type RunCommand = (
  command: string,
  args: string[],
  options?: RunOptions,
) => Promise<string>;

/** Error shape thrown by `execFile` (and by fakes that mimic it). */
export interface CommandFailure extends Error {
  code?: number | string;
  stdout?: string;
  stderr?: string;
}

export interface SlotPorts {
  backend: number;
  frontend: number;
  postgres: number;
}

export interface SlotRecordBase {
  id: string;
  slot: number;
  worktree: string;
  branch: string;
  head: string;
  detached: boolean;
  prunable: boolean;
  dirty: boolean;
  summary: StatusSummary;
  detail: string;
  diagnostics: ListenerDiagnostic[];
  conflict: boolean;
  stopBlockedReason: string | null;
  ports: SlotPorts;
}

/** Worktree-removal fields merged in by `buildSlotRecords`' `inspectRemoval`. */
export interface SlotRemovalState {
  removeWorktreeAllowed?: boolean;
  removeWorktreeBlockedReason?: string | null;
  upstream?: string | null;
  removalProtection?: RemovalProtection;
}

export interface SlotRecord extends SlotRecordBase, SlotRemovalState {
  frontendRunning: boolean;
  stopAllowed: boolean;
  releaseAllowed: boolean;
  deleteDataAllowed: boolean;
  startAllowed: boolean;
  reassignAllowed: boolean;
  restartAllowed: boolean;
}

export interface InspectUnmanagedListenersOptions {
  detail: string;
  worktrees: WorktreeLocation[];
  claimWorktree?: string | null;
  run?: RunCommand;
}

export interface SuggestAvailableSlotsOptions {
  records: Pick<SlotRecord, "slot">[];
  listeningPorts: Set<number>;
  first?: number;
  last?: number;
}

export interface BuildSlotRecordsOptions {
  worktrees: Worktree[];
  inspect?: (target: {
    worktree: string;
    slot: number;
  }) => Promise<WorktreeStatus>;
  isDirty?: (target: { worktree: string }) => Promise<boolean>;
  diagnose?: (
    options: InspectUnmanagedListenersOptions,
  ) => Promise<ListenerDiagnostic[]>;
  inspectRemoval?: (record: SlotRecordBase) => Promise<SlotRemovalState>;
}

export interface SlotActionOptions {
  id: string;
  records: SlotRecord[];
}

export interface StopSlotOptions extends SlotActionOptions {
  run?: RunCommand;
}

export interface StopAllSlotsOptions {
  records: SlotRecord[];
  stop?: (options: SlotActionOptions) => Promise<unknown>;
}

export interface BatchSlotRecord {
  id: string;
  slot: number;
  branch: string;
  error?: string;
}

export interface StopAllResult {
  stopped: BatchSlotRecord[];
  skipped: BatchSlotRecord[];
  failed: BatchSlotRecord[];
}
