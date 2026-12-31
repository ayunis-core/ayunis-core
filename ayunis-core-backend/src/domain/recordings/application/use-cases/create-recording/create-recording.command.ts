import type { RecordingOwner } from 'src/domain/recordings/domain/recording-owner';

export class CreateRecordingCommand {
  constructor(
    public readonly owner: RecordingOwner,
    /** Without one, the recording gets a placeholder name. */
    public readonly name?: string,
  ) {}
}
