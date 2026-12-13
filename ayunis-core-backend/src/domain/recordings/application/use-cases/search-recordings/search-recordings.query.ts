import type { UUID } from 'crypto';
import type { UploadTimeRange } from 'src/domain/recordings/application/models/recording-search.model';

export class SearchRecordingsQuery {
  constructor(
    public readonly queries: string[],
    /** The workspace of the chat searching, if any. */
    public readonly workspaceId: UUID | null,
    public readonly uploaded: UploadTimeRange = {},
    /** Only these recordings, when given; ids the user cannot read find nothing. */
    public readonly recordingIds?: UUID[],
  ) {}
}
