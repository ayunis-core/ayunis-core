import type { UUID } from 'crypto';
import type { SessionAuthenticationMethod } from 'src/iam/sessions/domain/value-objects/session-authentication-method.enum';

export const MFA_PENDING_TOKEN_TYPE = 'mfa_pending';

export interface MfaPendingJwtPayload {
  sub: UUID;
  /**
   * Discriminates this token from every other JWT signed with the shared
   * secret. Session token paths reject any payload carrying a `type` claim,
   * and `MfaPendingJwtService` rejects any token without exactly this type.
   */
  type: typeof MFA_PENDING_TOKEN_TYPE;
  /** True when the org requires MFA and the user still has to enroll. */
  enrollmentRequired: boolean;
  authenticationMethod: SessionAuthenticationMethod;
  zitadelSessionId: string | null;
}
