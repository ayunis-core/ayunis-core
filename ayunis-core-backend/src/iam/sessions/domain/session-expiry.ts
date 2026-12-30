import { SessionAuthenticationMethod } from 'src/iam/sessions/domain/value-objects/session-authentication-method.enum';

export interface SessionExpiry {
  /** Fixed end of the whole session family; null for password sessions. */
  familyExpiresAt: Date | null;
  expiresAt: Date;
}

/**
 * Password sessions slide with every rotation. SSO sessions slide only up to
 * the fixed end of their family, so users sign in at their provider again.
 */
export function sessionExpiry(params: {
  authenticationMethod: SessionAuthenticationMethod;
  familyExpiresAt?: Date | null;
  now: Date;
  ttlMs: number;
  ssoMaxAgeMs: number;
}): SessionExpiry {
  const slidingExpiry = new Date(params.now.getTime() + params.ttlMs);
  if (params.authenticationMethod !== SessionAuthenticationMethod.SSO) {
    return { familyExpiresAt: null, expiresAt: slidingExpiry };
  }
  const familyExpiresAt =
    params.familyExpiresAt ??
    new Date(params.now.getTime() + params.ssoMaxAgeMs);
  return {
    familyExpiresAt,
    expiresAt:
      familyExpiresAt < slidingExpiry ? familyExpiresAt : slidingExpiry,
  };
}
