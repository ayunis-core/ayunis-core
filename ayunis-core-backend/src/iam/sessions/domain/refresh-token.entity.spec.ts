import { SessionAuthenticationMethod } from 'src/iam/sessions/domain/value-objects/session-authentication-method.enum';
import { aRefreshToken } from 'src/iam/sessions/testing/refresh-token.fixtures';

describe('RefreshToken.inheritedFamilyExpiry', () => {
  it('does not restart the reauthentication window of an SSO token without a stored family end', () => {
    const expiresAt = new Date('2026-08-14T18:00:00.000Z');
    const token = aRefreshToken({
      authenticationMethod: SessionAuthenticationMethod.SSO,
      familyExpiresAt: null,
      expiresAt,
    });

    expect(token.inheritedFamilyExpiry()).toEqual(expiresAt);
  });
});
