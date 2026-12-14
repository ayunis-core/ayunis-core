import type { UUID } from 'crypto';
import type { UploadTimeRange } from 'src/domain/recordings/application/models/recording-search.model';

export class ListSearchableRecordingsQuery {
  constructor(
    /** The workspace of the chat listing, if any. */
    public readonly workspaceId: UUID | null,
    public readonly filter: {
      /** Words of the recording's name. */
      name?: string;
      /** Words of a speaker's name, or "Speaker N" for an unnamed speaker. */
      speaker?: string;
      uploaded: UploadTimeRange;
    },
    public readonly limit: number,
  ) {}
}
