import type { UUID } from 'crypto';

export class IssueEnvironmentSetupTokenCommand {
  constructor(public readonly environmentId: UUID) {}
}
