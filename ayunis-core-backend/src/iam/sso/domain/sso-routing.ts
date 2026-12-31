import type {
  OrgSsoConnection,
  SsoRouting,
} from 'src/iam/sso/domain/org-sso-connection.entity';

export type RequestedSsoRouting = Omit<SsoRouting, 'zitadelIdpId'> & {
  zitadelIdpId: string | null | undefined;
};

// Without a hint in the request, the current one is kept only if the mapping
// stays the same. An enabled connection can only gain domains, so the broker
// organization decides alone there.
export function resolveSsoRouting(
  current: OrgSsoConnection | null,
  requested: RequestedSsoRouting,
): SsoRouting {
  if (requested.zitadelIdpId !== undefined) {
    return { ...requested, zitadelIdpId: requested.zitadelIdpId };
  }
  const mappingUnchanged =
    current !== null &&
    (current.enabled || current.matchesEmailDomains(requested.emailDomains)) &&
    current.zitadelOrgId === requested.zitadelOrgId;
  return {
    ...requested,
    zitadelIdpId: mappingUnchanged ? current.zitadelIdpId : null,
  };
}
