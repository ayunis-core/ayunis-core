import type { RecordingListScope } from 'src/domain/recordings/domain/recording-owner';

export class ListRecordingsQuery {
  constructor(public readonly scope: RecordingListScope) {}
}
