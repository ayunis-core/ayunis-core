import type { EnvironmentManifest } from '@ayunis/environment-protocol';
import { randomUUID, type UUID } from 'crypto';
import { descriptionFromInstructions } from './description-from-instructions';
import { EnvironmentAssignments } from './environment-assignments';
import { EnvironmentConfirmations } from './environment-confirmations';
import {
  environmentOffers,
  type EnvironmentOffers,
} from './environment-offers';
import { SetupTokenStatus } from './setup-token-status.enum';

/**
 * What the runner reported about itself when it last opened a session; `null`
 * until a runner has connected.
 */
export type EnvironmentManifestSnapshot = EnvironmentManifest;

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
  readonly confirmations: EnvironmentConfirmations;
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
    confirmations?: EnvironmentConfirmations;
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
    this.confirmations =
      params.confirmations ?? EnvironmentConfirmations.none();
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

  /** A runner holds a credential it can open sessions with. */
  get hasCredential(): boolean {
    return this.credentialHash !== null;
  }

  /** The description from the environment's `AGENTS.md`, if it has one. */
  descriptionFromInstructions(): string | null {
    return descriptionFromInstructions(
      this.manifest?.instructions ?? null,
      Environment.DESCRIPTION_MAX_LENGTH,
    );
  }

  /** What the environment's runner offered when it last connected. */
  offers(): EnvironmentOffers {
    return environmentOffers(this.manifest);
  }

  /** The admin's description, or the one from `AGENTS.md` while it is empty. */
  effectiveDescription(): string | null {
    return this.description?.trim()
      ? this.description
      : this.descriptionFromInstructions();
  }
}
