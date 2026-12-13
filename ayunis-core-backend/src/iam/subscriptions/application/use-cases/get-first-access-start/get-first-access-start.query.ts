import type { UUID } from 'crypto';

export class GetFirstAccessStartQuery {
  constructor(public readonly orgId: UUID) {}
}
