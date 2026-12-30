import { SessionAuthenticationMethod } from 'src/iam/sessions/domain/value-objects/session-authentication-method.enum';

/** SSO is exempt from the organization's password-login switch. */
export function requiresPasswordLoginEnabled(
  method: SessionAuthenticationMethod,
): boolean {
  return method !== SessionAuthenticationMethod.SSO;
}
