import { ApiError } from '@/shared/api/transport';
import { describe, expect, it } from 'vitest';
import { getSsoErrorKey } from '@/pages/super-admin-settings/org/api/ssoMutationError';

describe(getSsoErrorKey.name, () => {
  it('explains why SSO cannot be disabled while passwordless users exist', () => {
    const error = new ApiError(409, { code: 'SSO_PASSWORDLESS_USERS_EXIST' });

    expect(getSsoErrorKey(error)).toBe('sso.errors.passwordlessUsersExist');
  });
});
