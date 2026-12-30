import type { UUID } from 'crypto';
import { randomUUID } from 'crypto';

export class ApiKey {
  static readonly KEY_PREFIX = 'ayk_live_';
  static readonly LOOKUP_PREFIX_LENGTH = 12;

  public id: UUID;
  public name: string;
  public description: string | null;
  public prefix: string;
  public hash: string;
  public expiresAt: Date | null;
  public revokedAt: Date | null;
  public orgId: UUID;
  public createdByUserId: UUID | null;
  public createdAt: Date;
  public updatedAt: Date;

  constructor(params: {
    id?: UUID;
    name: string;
    description?: string | null;
    prefix: string;
    hash: string;
    expiresAt?: Date | null;
    revokedAt?: Date | null;
    orgId: UUID;
    createdByUserId: UUID | null;
    createdAt?: Date;
    updatedAt?: Date;
  }) {
    this.id = params.id ?? randomUUID();
    this.name = params.name;
    this.description = params.description ?? null;
    this.prefix = params.prefix;
    this.hash = params.hash;
    this.expiresAt = params.expiresAt ?? null;
    this.revokedAt = params.revokedAt ?? null;
    this.orgId = params.orgId;
    this.createdByUserId = params.createdByUserId;
    this.createdAt = params.createdAt ?? new Date();
    this.updatedAt = params.updatedAt ?? new Date();
  }

  static formatSecret(randomPart: string): { secret: string; prefix: string } {
    return {
      secret: `${ApiKey.KEY_PREFIX}${randomPart}`,
      prefix: randomPart.slice(0, ApiKey.LOOKUP_PREFIX_LENGTH),
    };
  }

  /** Returns null when the token does not have the format of an API key. */
  static lookupPrefixOf(token: string): string | null {
    if (!token.startsWith(ApiKey.KEY_PREFIX)) {
      return null;
    }
    const randomPart = token.slice(ApiKey.KEY_PREFIX.length);
    if (randomPart.length < ApiKey.LOOKUP_PREFIX_LENGTH) {
      return null;
    }
    return randomPart.slice(0, ApiKey.LOOKUP_PREFIX_LENGTH);
  }

  isRevoked(): boolean {
    return this.revokedAt !== null;
  }

  // Asks for "still valid" and negates it, so an unreadable expiry date counts
  // as expired instead of never expiring.
  isExpired(now: Date): boolean {
    const stillValid =
      this.expiresAt === null || this.expiresAt.getTime() > now.getTime();
    return !stillValid;
  }

  isActive(now: Date): boolean {
    return !this.isRevoked() && !this.isExpired(now);
  }
}
