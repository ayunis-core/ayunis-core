import type { UUID } from 'crypto';

export class AnonymiseOrgUsageCommand {
  constructor(public readonly orgId: UUID) {}
}
