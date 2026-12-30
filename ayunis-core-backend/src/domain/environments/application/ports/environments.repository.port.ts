import type { UUID } from 'crypto';
import type {
  Environment,
  EnvironmentManifestSnapshot,
} from 'src/domain/environments/domain/environment.entity';
import type { RunnerCredential } from 'src/domain/environments/application/models/runner-credential.model';
import type { EnvironmentAssignments } from 'src/domain/environments/domain/environment-assignments';
import type { EnvironmentConfirmations } from 'src/domain/environments/domain/environment-confirmations';

export interface EnvironmentChanges {
  name?: string;
  description?: string | null;
  instructions?: string | null;
  /** Replaces every assignment of the environment. */
  assignments?: EnvironmentAssignments;
  confirmations?: EnvironmentConfirmations;
}

export interface SetupTokenChange {
  hash: string;
  expiresAt: Date;
}

export interface RunnerActivity {
  seenAt: Date;
  /** Replaces the stored manifest; omitted, it stays. */
  manifest?: EnvironmentManifestSnapshot;
}

/**
 * `team_not_found`: a team to assign was deleted after it was checked, so
 * nothing was written.
 */
export type EnvironmentWriteResult =
  | { status: 'ok'; environment: Environment }
  | { status: 'not_found' }
  | { status: 'name_taken' }
  | { status: 'team_not_found' };

export abstract class EnvironmentsRepository {
  abstract findAllByOrg(orgId: UUID): Promise<Environment[]>;

  abstract findByIdInOrg(id: UUID, orgId: UUID): Promise<Environment | null>;

  /**
   * The environments of the organization assigned to it as a whole or to one
   * of the teams.
   */
  abstract findAssigned(orgId: UUID, teamIds: UUID[]): Promise<Environment[]>;

  abstract create(environment: Environment): Promise<EnvironmentWriteResult>;

  /** Writes only the given fields; `not_found` for another org's environment. */
  abstract update(
    id: UUID,
    orgId: UUID,
    changes: EnvironmentChanges,
  ): Promise<EnvironmentWriteResult>;

  /** Replaces the setup token; leaves the credential as it is. */
  abstract replaceSetupToken(
    id: UUID,
    orgId: UUID,
    token: SetupTokenChange,
  ): Promise<Environment | null>;

  /** `false` when the organization has no such environment. */
  abstract delete(id: UUID, orgId: UUID): Promise<boolean>;

  /** The organization of the environment a setup token was issued for. */
  abstract findOrgIdBySetupTokenHash(
    setupTokenHash: string,
  ): Promise<UUID | null>;

  /**
   * Exchanges an unexpired setup token for a credential in one conditional
   * write: the token is used up and the previous credential replaced. Of
   * concurrent exchanges of the same token at most one succeeds; `null` for
   * an unknown, used or expired token.
   */
  abstract exchangeSetupToken(
    setupTokenHash: string,
    credentialHash: string,
    now: Date,
  ): Promise<RunnerCredential | null>;

  abstract findRunnerCredential(
    credentialHash: string,
  ): Promise<RunnerCredential | null>;

  /**
   * Records that the runner holding the credential was seen; `false` when the
   * credential was revoked or replaced meanwhile.
   */
  abstract recordRunnerActivity(
    credential: RunnerCredential,
    activity: RunnerActivity,
  ): Promise<boolean>;

  /** Revokes the runner's credential; `null` for another org's environment. */
  abstract revokeCredential(id: UUID, orgId: UUID): Promise<Environment | null>;
}
