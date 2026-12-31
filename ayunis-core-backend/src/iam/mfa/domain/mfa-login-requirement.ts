/**
 * What a login still has to do after the password check: enter a code
 * ('verify'), set up MFA first ('enroll'), or nothing ('none').
 */
export type MfaLoginRequirement = 'none' | 'verify' | 'enroll';

export function mfaLoginRequirement(facts: {
  totpConfirmed: boolean;
  orgRequiresMfa: boolean;
}): MfaLoginRequirement {
  if (facts.totpConfirmed) return 'verify';
  return facts.orgRequiresMfa ? 'enroll' : 'none';
}
