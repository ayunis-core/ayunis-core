import type { ReleaseNote } from 'src/domain/release-notes/domain/release-note.entity';

/** A release note as one user sees it. */
export interface UserReleaseNote {
  readonly note: ReleaseNote;
  /** Announced after the user joined and not opened by them yet. */
  readonly unread: boolean;
}

/** An instant-open release note as one user sees it. */
export interface UserInstantOpenReleaseNote extends UserReleaseNote {
  /** Opened for the user right away before, which does not read it. */
  readonly instantOpened: boolean;
}
