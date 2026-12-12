import type { Trial } from 'src/iam/trials/domain/trial.entity';
import type { UUID } from 'crypto';

export interface TrialChanges {
  creditAllowance?: number;
  countingSince?: Date;
}

export abstract class TrialRepository {
  abstract create(trial: Trial): Promise<Trial>;
  abstract findByOrgId(orgId: UUID): Promise<Trial | null>;
  /** Returns the updated trial, or `null` when the organization has none. */
  abstract update(orgId: UUID, changes: TrialChanges): Promise<Trial | null>;
}
