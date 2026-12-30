import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { randomBytes, randomUUID, type UUID } from 'crypto';
import { sha256Hex } from 'src/common/util/sha256.util';
import { getMillisecondsFromJwtExpiry } from 'src/common/util/jwt.util';
import { RefreshToken } from 'src/iam/sessions/domain/refresh-token.entity';
import { sessionExpiry } from 'src/iam/sessions/domain/session-expiry';
import type { SessionAuthenticationMethod } from 'src/iam/sessions/domain/value-objects/session-authentication-method.enum';
import type { SessionClient } from 'src/common/context/session-client';

/**
 * Builds opaque refresh tokens. The plaintext (32 random bytes, base64url) is
 * returned once for the cookie; only its SHA-256 hash is stored on the entity.
 */
@Injectable()
export class RefreshTokenFactory {
  constructor(private readonly configService: ConfigService) {}

  create(params: {
    userId: UUID;
    familyId: UUID;
    authenticationMethod: SessionAuthenticationMethod;
    zitadelSessionId: string | null;
    familyExpiresAt?: Date | null;
    client?: SessionClient | null;
  }): {
    token: RefreshToken;
    plaintext: string;
  } {
    const plaintext = randomBytes(32).toString('base64url');
    const { familyExpiresAt, expiresAt } = sessionExpiry({
      authenticationMethod: params.authenticationMethod,
      familyExpiresAt: params.familyExpiresAt,
      now: new Date(),
      ttlMs: this.ttlMs(),
      ssoMaxAgeMs: this.ssoMaxAgeMs(),
    });
    const token = new RefreshToken({
      userId: params.userId,
      familyId: params.familyId,
      tokenHash: sha256Hex(plaintext),
      authenticationMethod: params.authenticationMethod,
      zitadelSessionId: params.zitadelSessionId,
      familyExpiresAt,
      client: params.client ?? null,
      expiresAt,
    });
    return { token, plaintext };
  }

  newFamilyId(): UUID {
    return randomUUID();
  }

  private ttlMs(): number {
    return getMillisecondsFromJwtExpiry(
      this.configService.get<string>('auth.jwt.refreshTokenExpiresIn', '7d'),
    );
  }

  private ssoMaxAgeMs(): number {
    return (
      this.configService.get<number>(
        'ssoOidc.reauthenticationMaxAgeSeconds',
        86_400,
      ) * 1000
    );
  }
}
