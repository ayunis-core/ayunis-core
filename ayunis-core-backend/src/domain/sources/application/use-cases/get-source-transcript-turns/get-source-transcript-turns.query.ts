import type { UUID } from 'crypto';

export class GetSourceTranscriptTurnsQuery {
  constructor(public readonly sourceId: UUID) {}
}
