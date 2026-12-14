import type { UUID } from 'crypto';

export class MarkReleaseNoteInstantOpenedCommand {
  constructor(public readonly id: UUID) {}
}
