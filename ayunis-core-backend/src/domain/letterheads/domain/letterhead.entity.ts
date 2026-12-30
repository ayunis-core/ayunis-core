import type { UUID } from 'crypto';
import { randomUUID } from 'crypto';
import type { DocumentFontFamily } from 'src/domain/documents/domain/value-objects/document-typography';
import type { PageMargins } from './value-objects/page-margins';
import { createPageMargins } from './value-objects/page-margins';

/** An omitted field keeps its value; null clears it. */
export interface LetterheadChanges {
  name?: string;
  description?: string | null;
  fontFamily?: DocumentFontFamily | null;
  fontSizePt?: number | null;
  firstPageStoragePath?: string;
  /** A new continuation page wins over removing the current one. */
  continuationPageStoragePath?: string;
  removeContinuationPage?: boolean;
  firstPageMargins?: PageMargins;
  continuationPageMargins?: PageMargins;
}

export class Letterhead {
  public readonly id: UUID;
  public readonly orgId: UUID;
  public readonly name: string;
  public readonly description: string | null;
  public readonly fontFamily: DocumentFontFamily | null;
  public readonly fontSizePt: number | null;
  public readonly firstPageStoragePath: string;
  public readonly continuationPageStoragePath: string | null;
  public readonly firstPageMargins: PageMargins;
  public readonly continuationPageMargins: PageMargins;
  public readonly createdAt: Date;
  public readonly updatedAt: Date;

  constructor(params: {
    id?: UUID;
    orgId: UUID;
    name: string;
    description?: string | null;
    fontFamily?: DocumentFontFamily | null;
    fontSizePt?: number | null;
    firstPageStoragePath: string;
    continuationPageStoragePath?: string | null;
    firstPageMargins: PageMargins;
    continuationPageMargins: PageMargins;
    createdAt?: Date;
    updatedAt?: Date;
  }) {
    this.id = params.id ?? randomUUID();
    this.orgId = params.orgId;
    this.name = params.name;
    this.fontFamily = params.fontFamily ?? null;
    this.fontSizePt = params.fontSizePt ?? null;
    this.description = params.description ?? null;
    this.firstPageStoragePath = params.firstPageStoragePath;
    this.continuationPageStoragePath =
      params.continuationPageStoragePath ?? null;
    this.firstPageMargins = createPageMargins(params.firstPageMargins);
    this.continuationPageMargins = createPageMargins(
      params.continuationPageMargins,
    );
    this.createdAt = params.createdAt ?? new Date();
    this.updatedAt = params.updatedAt ?? new Date();
  }

  withChanges(changes: LetterheadChanges, now: Date): Letterhead {
    return new Letterhead({
      id: this.id,
      orgId: this.orgId,
      name: changes.name ?? this.name,
      description: keepOrReplace(this.description, changes.description),
      fontFamily: keepOrReplace(this.fontFamily, changes.fontFamily),
      fontSizePt: keepOrReplace(this.fontSizePt, changes.fontSizePt),
      firstPageStoragePath:
        changes.firstPageStoragePath ?? this.firstPageStoragePath,
      continuationPageStoragePath:
        changes.continuationPageStoragePath ??
        (changes.removeContinuationPage
          ? null
          : this.continuationPageStoragePath),
      firstPageMargins: changes.firstPageMargins ?? this.firstPageMargins,
      continuationPageMargins:
        changes.continuationPageMargins ?? this.continuationPageMargins,
      createdAt: this.createdAt,
      // The timestamp is also the version concurrent updates compare, so it
      // has to move even when two updates share a millisecond.
      updatedAt: new Date(
        Math.max(now.getTime(), this.updatedAt.getTime() + 1),
      ),
    });
  }
}

function keepOrReplace<T>(
  current: T | null,
  change: T | null | undefined,
): T | null {
  return change === undefined ? current : change;
}
