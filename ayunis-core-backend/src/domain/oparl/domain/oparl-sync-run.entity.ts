import type { UUID } from 'crypto';
import { randomUUID } from 'crypto';
import type { OparlEntityType } from './oparl-entity-type.enum';
import {
  incompleteListingReason,
  reconciliationVerdict,
  type OparlListingOutcome,
  type OparlTypeReconciliation,
} from './oparl-reconciliation';

export enum OparlSyncKind {
  /** The first complete import of a system. */
  INITIAL = 'initial',
  /** Changes since the last successful sync. */
  DELTA = 'delta',
  /** A complete listing that also removes what the system no longer lists. */
  FULL = 'full',
}

export enum OparlSyncRunStatus {
  RUNNING = 'running',
  SUCCEEDED = 'succeeded',
  /** Finished, but a full listing was incomplete or would have removed too much; nothing was removed. */
  SUSPICIOUS = 'suspicious',
  FAILED = 'failed',
}

export type OparlTypeCounts = Partial<Record<OparlEntityType, number>>;

export interface OparlSyncRunStats {
  /** List pages fetched. */
  pages: number;
  written: OparlTypeCounts;
  deleted: OparlTypeCounts;
  /** Why a full listing removed nothing, when it did not. */
  reconciliation?: string;
}

export interface OparlSyncRunParams {
  id?: UUID;
  systemId: UUID;
  kind: OparlSyncKind;
  status?: OparlSyncRunStatus;
  modifiedSince: Date | null;
  startedAt?: Date;
  finishedAt?: Date | null;
  error?: string | null;
  stats?: OparlSyncRunStats;
}

/** How a run ends, decided before anything is removed. */
export interface OparlRunConclusion {
  status: OparlSyncRunStatus;
  error: string | null;
  /** Why the run removes nothing although it reconciles. */
  reconciliation?: string;
  /** Whether what the system no longer lists is to be removed. */
  removesUnlisted: boolean;
}

export class OparlSyncRun {
  readonly id: UUID;
  readonly systemId: UUID;
  readonly kind: OparlSyncKind;
  status: OparlSyncRunStatus;
  /** The `modified_since` of a delta; `null` for a complete listing. */
  readonly modifiedSince: Date | null;
  readonly startedAt: Date;
  finishedAt: Date | null;
  error: string | null;
  stats: OparlSyncRunStats;

  constructor(params: OparlSyncRunParams) {
    this.id = params.id ?? randomUUID();
    this.systemId = params.systemId;
    this.kind = params.kind;
    this.status = params.status ?? OparlSyncRunStatus.RUNNING;
    this.modifiedSince = params.modifiedSince;
    this.startedAt = params.startedAt ?? new Date();
    this.finishedAt = params.finishedAt ?? null;
    this.error = params.error ?? null;
    this.stats = params.stats ?? { pages: 0, written: {}, deleted: {} };
  }

  /** Whether the run removes what the system no longer lists. */
  get reconciles(): boolean {
    return this.kind !== OparlSyncKind.DELTA;
  }

  /** Goes on with the stats an interrupted attempt saved, if it saved any. */
  resumeWith(stats: OparlSyncRunStats | undefined): void {
    this.stats = stats ?? this.stats;
  }

  recordWritten(counts: OparlTypeCounts): void {
    addCounts(this.stats.written, counts);
  }

  recordDeleted(counts: OparlTypeCounts): void {
    addCounts(this.stats.deleted, counts);
  }

  /** Whether the listing is complete enough to look for rows it did not contain. */
  reconcilesAfter(listing: OparlListingOutcome): boolean {
    return this.reconciles && !incompleteListingReason(listing);
  }

  /**
   * How the run ends after its listing. A delta or initial import whose
   * listing stopped failed; a full listing that is incomplete, or would
   * remove too much (`unlisted`, counted only if `reconcilesAfter`), is
   * suspicious and removes nothing.
   */
  conclusionAfter(
    listing: OparlListingOutcome,
    unlisted: OparlTypeReconciliation[],
  ): OparlRunConclusion {
    const { listingError } = listing;
    if (listingError && this.kind !== OparlSyncKind.FULL)
      return {
        status: OparlSyncRunStatus.FAILED,
        error: listingError,
        removesUnlisted: false,
      };
    const verdict = this.reconciles
      ? reconciliationVerdict(incompleteListingReason(listing), unlisted)
      : null;
    if (verdict && !verdict.deletes)
      return {
        status: OparlSyncRunStatus.SUSPICIOUS,
        error: listingError ?? verdict.reason,
        reconciliation: verdict.reason,
        removesUnlisted: false,
      };
    return {
      status: OparlSyncRunStatus.SUCCEEDED,
      error: listingError ?? this.stats.reconciliation ?? null,
      removesUnlisted: verdict !== null,
    };
  }

  conclude(conclusion: OparlRunConclusion, now: Date): void {
    if (conclusion.reconciliation !== undefined)
      this.stats.reconciliation = conclusion.reconciliation;
    this.finish(conclusion.status, conclusion.error, now);
  }

  fail(error: string, now: Date): void {
    this.finish(OparlSyncRunStatus.FAILED, error, now);
  }

  private finish(
    status: OparlSyncRunStatus,
    error: string | null,
    now: Date,
  ): void {
    this.status = status;
    this.error = error;
    this.finishedAt = now;
  }
}

function addCounts(target: OparlTypeCounts, source: OparlTypeCounts): void {
  for (const [type, n] of Object.entries(source) as Array<
    [OparlEntityType, number]
  >)
    target[type] = (target[type] ?? 0) + n;
}
