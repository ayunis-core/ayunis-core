import { resolveSsoRouting } from 'src/iam/sso/domain/sso-routing';
import { anOrgSsoConnection } from 'src/iam/sso/testing/org-sso-connection.fixtures';

describe(resolveSsoRouting.name, () => {
  it.each([true, false])(
    'does not carry an IdP hint over to another broker organization (enabled: %s)',
    (enabled) => {
      const current = anOrgSsoConnection({
        enabled,
        zitadelIdpId: 'zitadel-idp-1',
      });

      expect(
        resolveSsoRouting(current, {
          emailDomains: ['stadt.example'],
          zitadelOrgId: 'zitadel-org-2',
          zitadelIdpId: undefined,
        }).zitadelIdpId,
      ).toBeNull();
    },
  );
});
