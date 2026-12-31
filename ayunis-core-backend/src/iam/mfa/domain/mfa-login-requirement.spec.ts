import { mfaLoginRequirement } from 'src/iam/mfa/domain/mfa-login-requirement';

describe(mfaLoginRequirement.name, () => {
  it.each([
    { totpConfirmed: true, orgRequiresMfa: true, expected: 'verify' },
    { totpConfirmed: true, orgRequiresMfa: false, expected: 'verify' },
    { totpConfirmed: false, orgRequiresMfa: true, expected: 'enroll' },
    { totpConfirmed: false, orgRequiresMfa: false, expected: 'none' },
  ])(
    'answers $expected for confirmed TOTP: $totpConfirmed, required by the org: $orgRequiresMfa',
    ({ expected, ...facts }) => {
      expect(mfaLoginRequirement(facts)).toBe(expected);
    },
  );
});
