import type { UUID } from 'crypto';
import { randomUUID } from 'crypto';
import {
  emailDomainFromAddress,
  normalizeEmailDomain,
  normalizeEmailDomains,
  normalizeZitadelIdpId,
  normalizeZitadelOrgId,
} from 'src/iam/sso/domain/sso-connection-values';
import {
  InvalidSsoConfigurationError,
  SsoConnectionMustBeDisabledError,
  SsoMustRemainEnabledError,
} from 'src/iam/sso/domain/sso.errors';

export interface OrgSsoConnectionParams {
  id?: UUID;
  orgId: UUID;
  emailDomains?: SsoEmailDomain[];
  emailDomain?: string;
  domainVerifiedAt?: Date;
  zitadelOrgId: string | null;
  zitadelIdpId?: string | null;
  enabled?: boolean;
  jitProvisioningEnabled?: boolean;
  localPasswordLoginEnabled?: boolean;
  createdAt?: Date;
  updatedAt?: Date;
}

export interface SsoEmailDomain {
  emailDomain: string;
  verifiedAt: Date;
}

export interface SsoRouting {
  emailDomains: string[];
  zitadelOrgId: string | null;
  zitadelIdpId: string | null;
}

export class OrgSsoConnection {
  id: UUID;
  orgId: UUID;
  emailDomains: SsoEmailDomain[];
  zitadelOrgId: string | null;
  // Optional IdP hint. When set, the broker skips its own login page and
  // redirects straight to the customer's provider.
  zitadelIdpId: string | null;
  enabled: boolean;
  jitProvisioningEnabled: boolean;
  localPasswordLoginEnabled: boolean;
  createdAt: Date;
  updatedAt: Date;

  constructor(params: OrgSsoConnectionParams) {
    this.id = params.id ?? randomUUID();
    this.orgId = params.orgId;
    this.emailDomains = this.normalizeEmailDomains(params);
    this.zitadelOrgId =
      params.zitadelOrgId === null
        ? null
        : normalizeZitadelOrgId(params.zitadelOrgId);
    this.zitadelIdpId =
      params.zitadelIdpId === null || params.zitadelIdpId === undefined
        ? null
        : normalizeZitadelIdpId(params.zitadelIdpId);
    this.enabled = params.enabled ?? false;
    this.jitProvisioningEnabled = params.jitProvisioningEnabled ?? false;
    this.localPasswordLoginEnabled = params.localPasswordLoginEnabled ?? true;
    this.createdAt = params.createdAt ?? new Date();
    this.updatedAt = params.updatedAt ?? new Date();
  }

  static create(orgId: UUID, routing: SsoRouting, now: Date): OrgSsoConnection {
    return new OrgSsoConnection({
      ...routing,
      orgId,
      emailDomains: routing.emailDomains.map((emailDomain) => ({
        emailDomain,
        verifiedAt: now,
      })),
      createdAt: now,
      updatedAt: now,
    });
  }

  get emailDomain(): string {
    return this.emailDomains[0].emailDomain;
  }

  get domainVerifiedAt(): Date {
    return this.emailDomains[0].verifiedAt;
  }

  get routing(): SsoRouting {
    return {
      emailDomains: this.emailDomains.map(({ emailDomain }) => emailDomain),
      zitadelOrgId: this.zitadelOrgId,
      zitadelIdpId: this.zitadelIdpId,
    };
  }

  isAvailable(): this is OrgSsoConnection & { zitadelOrgId: string } {
    return this.enabled && this.zitadelOrgId !== null;
  }

  admitsIdentity(zitadelOrgId: string, email: string): boolean {
    return this.zitadelOrgId === zitadelOrgId && this.admitsEmail(email);
  }

  admitsEmail(email: string): boolean {
    const emailDomain = emailDomainFromAddress(email);
    return emailDomain !== null && this.hasEmailDomain(emailDomain);
  }

  hasEmailDomain(value: string): boolean {
    const normalized = normalizeEmailDomain(value);
    return this.emailDomains.some(
      ({ emailDomain }) => emailDomain === normalized,
    );
  }

  matchesEmailDomains(values: string[]): boolean {
    const normalized = normalizeEmailDomains(values);
    return (
      this.emailDomains.length === normalized.length &&
      this.emailDomains.every(
        ({ emailDomain }, index) => emailDomain === normalized[index],
      )
    );
  }

  matchesRouting(routing: SsoRouting): boolean {
    return (
      this.matchesEmailDomains(routing.emailDomains) &&
      this.zitadelOrgId === routing.zitadelOrgId &&
      this.zitadelIdpId === routing.zitadelIdpId
    );
  }

  assertCanReconfigure(routing: SsoRouting): void {
    if (this.enabled && !this.isDomainAddition(routing)) {
      throw new SsoConnectionMustBeDisabledError(this.orgId);
    }
  }

  reconfigure(routing: SsoRouting, now: Date): OrgSsoConnection {
    this.assertCanReconfigure(routing);
    const verifiedAtByDomain = new Map(
      this.emailDomains.map(({ emailDomain, verifiedAt }) => [
        emailDomain,
        verifiedAt,
      ]),
    );
    return new OrgSsoConnection({
      ...this,
      ...routing,
      emailDomains: routing.emailDomains.map((emailDomain) => ({
        emailDomain,
        verifiedAt: verifiedAtByDomain.get(emailDomain) ?? now,
      })),
      updatedAt: now,
    });
  }

  assertCanEnable(hasCanonicalEmailDomains: boolean): void {
    if (!this.zitadelOrgId) {
      throw new InvalidSsoConfigurationError('zitadelOrgId');
    }
    if (!hasCanonicalEmailDomains) {
      throw new InvalidSsoConfigurationError('emailDomains');
    }
  }

  assertCanDisable(): void {
    if (!this.localPasswordLoginEnabled) {
      throw new SsoMustRemainEnabledError(this.orgId);
    }
  }

  assertCanRequireSso(hasCanonicalEmailDomains: boolean): void {
    if (!this.isAvailable()) {
      throw new InvalidSsoConfigurationError('enabled');
    }
    if (!hasCanonicalEmailDomains) {
      throw new InvalidSsoConfigurationError('emailDomains');
    }
  }

  assertCanChangeIdp(): void {
    if (!this.localPasswordLoginEnabled) {
      throw new InvalidSsoConfigurationError('localPasswordLoginEnabled');
    }
  }

  canLinkAccount(isLinked: boolean): boolean {
    return this.localPasswordLoginEnabled && !isLinked;
  }

  private isDomainAddition(routing: SsoRouting): boolean {
    return (
      this.zitadelOrgId === routing.zitadelOrgId &&
      this.zitadelIdpId === routing.zitadelIdpId &&
      this.emailDomains.every(({ emailDomain }) =>
        routing.emailDomains.includes(emailDomain),
      )
    );
  }

  private normalizeEmailDomains(
    params: OrgSsoConnectionParams,
  ): SsoEmailDomain[] {
    const domains =
      params.emailDomains ??
      (params.emailDomain && params.domainVerifiedAt
        ? [
            {
              emailDomain: params.emailDomain,
              verifiedAt: params.domainVerifiedAt,
            },
          ]
        : []);
    const normalizedValues = normalizeEmailDomains(
      domains.map(({ emailDomain }) => emailDomain),
    );
    const verifiedAtByDomain = new Map(
      domains.map(({ emailDomain, verifiedAt }) => [
        normalizeEmailDomain(emailDomain),
        verifiedAt,
      ]),
    );
    return normalizedValues.map((emailDomain) => ({
      emailDomain,
      verifiedAt: verifiedAtByDomain.get(emailDomain) as Date,
    }));
  }
}
