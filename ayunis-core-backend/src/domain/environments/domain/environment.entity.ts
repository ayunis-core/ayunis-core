import { randomUUID, type UUID } from 'crypto';
import { EnvironmentAssignments } from './environment-assignments';
import { SetupTokenStatus } from './setup-token-status.enum';

/**
 * What the runner reported about itself when it last opened a session; `null`
 * until a runner has connected.
 */
export type EnvironmentManifestSnapshot = object;

export class Environment {
  static readonly NAME_MAX_LENGTH = 100;
  static readonly DESCRIPTION_MAX_LENGTH = 1000;
  static readonly INSTRUCTIONS_MAX_LENGTH = 10_000;
  static readonly SETUP_TOKEN_TTL_MS = 24 * 60 * 60 * 1000;

  readonly id: UUID;
  readonly orgId: UUID;
  readonly name: string;
  readonly description: string | null;
  readonly instructions: string | null;
  readonly setupTokenHash: string | null;
  readonly setupTokenExpiresAt: Date | null;
  readonly credentialHash: string | null;
  readonly lastSeenAt: Date | null;
  readonly manifest: EnvironmentManifestSnapshot | null;
  readonly assignments: EnvironmentAssignments;
  readonly createdAt: Date;
  readonly updatedAt: Date;

  constructor(params: {
    id?: UUID;
    orgId: UUID;
    name: string;
    description?: string | null;
    instructions?: string | null;
    setupTokenHash?: string | null;
    setupTokenExpiresAt?: Date | null;
    credentialHash?: string | null;
    lastSeenAt?: Date | null;
    manifest?: EnvironmentManifestSnapshot | null;
    assignments?: EnvironmentAssignments;
    createdAt?: Date;
    updatedAt?: Date;
  }) {
    this.id = params.id ?? randomUUID();
    this.orgId = params.orgId;
    this.name = params.name;
    this.description = params.description ?? null;
    this.instructions = params.instructions ?? null;
    this.setupTokenHash = params.setupTokenHash ?? null;
    this.setupTokenExpiresAt = params.setupTokenExpiresAt ?? null;
    this.credentialHash = params.credentialHash ?? null;
    this.lastSeenAt = params.lastSeenAt ?? null;
    this.manifest = params.manifest ?? null;
    this.assignments = params.assignments ?? EnvironmentAssignments.none();
    this.createdAt = params.createdAt ?? new Date();
    this.updatedAt = params.updatedAt ?? new Date();
  }

  setupTokenStatus(now: Date = new Date()): SetupTokenStatus {
    if (!this.setupTokenHash || !this.setupTokenExpiresAt) {
      return SetupTokenStatus.NONE;
    }
    return this.setupTokenExpiresAt.getTime() > now.getTime()
      ? SetupTokenStatus.ACTIVE
      : SetupTokenStatus.EXPIRED;
  }
}
