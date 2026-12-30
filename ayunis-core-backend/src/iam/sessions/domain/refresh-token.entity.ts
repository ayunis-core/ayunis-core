import type { UUID } from 'crypto';
import { randomUUID } from 'crypto';
import { SessionAuthenticationMethod } from 'src/iam/sessions/domain/value-objects/session-authentication-method.enum';
import type { SessionClient } from 'src/common/context/session-client';

export interface RefreshTokenParams {
  id?: UUID;
  userId: UUID;
  familyId: UUID;
  tokenHash: string;
  authenticationMethod: SessionAuthenticationMethod;
  zitadelSessionId?: string | null;
  familyExpiresAt?: Date | null;
  client?: SessionClient | null;
  expiresAt: Date;
  usedAt?: Date | null;
  revokedAt?: Date | null;
  replacedByTokenId?: UUID | null;
  createdAt?: Date;
  updatedAt?: Date;
}

/**
 * A single server-side refresh token. Rotation marks the presented token used
 * and issues a successor in the same `familyId`; reuse of a revoked or
 * past-grace token revokes the whole family (theft response). Only the SHA-256
 * hash of the opaque token value is stored.
 */
export class RefreshToken {
  id: UUID;
  userId: UUID;
  familyId: UUID;
  tokenHash: string;
  authenticationMethod: SessionAuthenticationMethod;
  zitadelSessionId: string | null;
  familyExpiresAt: Date | null;
  client: SessionClient | null;
  expiresAt: Date;
  usedAt: Date | null;
  revokedAt: Date | null;
  replacedByTokenId: UUID | null;
  createdAt: Date;
  updatedAt: Date;

  constructor(params: RefreshTokenParams) {
    this.id = params.id ?? randomUUID();
    this.userId = params.userId;
    this.familyId = params.familyId;
    this.tokenHash = params.tokenHash;
    this.authenticationMethod = params.authenticationMethod;
    this.zitadelSessionId = params.zitadelSessionId ?? null;
    this.familyExpiresAt = params.familyExpiresAt ?? null;
    this.client = params.client ?? null;
    this.expiresAt = params.expiresAt;
    this.usedAt = params.usedAt ?? null;
    this.revokedAt = params.revokedAt ?? null;
    this.replacedByTokenId = params.replacedByTokenId ?? null;
    this.createdAt = params.createdAt ?? new Date();
    this.updatedAt = params.updatedAt ?? new Date();
  }

  isExpired(now: Date = new Date()): boolean {
    return this.expiresAt.getTime() <= now.getTime();
  }

  isRevoked(): boolean {
    return this.revokedAt !== null;
  }

  /**
   * The family end a successor or fork must keep. SSO tokens from before family
   * ends were stored fall back to their own expiry, so they can't be extended.
   */
  inheritedFamilyExpiry(): Date | undefined {
    if (this.authenticationMethod !== SessionAuthenticationMethod.SSO) {
      return undefined;
    }
    return this.familyExpiresAt ?? this.expiresAt;
  }
}
