import { Transactional } from '@nestjs-cls/transactional';
import { Injectable, Logger } from '@nestjs/common';
import { HandleUnexpectedErrors } from 'src/common/decorators/handle-unexpected-errors.decorator';
import { FindOrgByIdQuery } from 'src/iam/orgs/application/use-cases/find-org-by-id/find-org-by-id.query';
import { FindOrgByIdUseCase } from 'src/iam/orgs/application/use-cases/find-org-by-id/find-org-by-id.use-case';
import {
  OrgSsoConnectionsRepository,
  SsoConnectionUniqueConstraintError,
  type OrgSsoConnectionDomainState,
} from 'src/iam/sso/application/ports/org-sso-connections.repository.port';
import {
  SsoConnectionChangedError,
  SsoConnectionConflictError,
  SsoConnectionNotFoundError,
  SsoDomainAccountConflictError,
  UnexpectedSsoError,
} from 'src/iam/sso/application/sso.errors';
import { ConfigureOrgSsoConnectionCommand } from 'src/iam/sso/application/use-cases/configure-org-sso-connection/configure-org-sso-connection.command';
import {
  OrgSsoConnection,
  type SsoRouting,
} from 'src/iam/sso/domain/org-sso-connection.entity';
import {
  InvalidSsoConfigurationError,
  SsoConnectionMustBeDisabledError,
} from 'src/iam/sso/domain/sso.errors';
import {
  resolveSsoRouting,
  type RequestedSsoRouting,
} from 'src/iam/sso/domain/sso-routing';
import { InvalidSsoConnectionValueError } from 'src/iam/sso/domain/invalid-sso-connection-value.error';
import {
  normalizeEmailDomains,
  normalizeZitadelIdpId,
  normalizeZitadelOrgId,
} from 'src/iam/sso/domain/sso-connection-values';
import { HasUsersOutsideOrgWithEmailDomainsUseCase } from 'src/iam/users/application/use-cases/has-users-outside-org-with-email-domains/has-users-outside-org-with-email-domains.use-case';
import { HasUsersOutsideOrgWithEmailDomainsQuery } from 'src/iam/users/application/use-cases/has-users-outside-org-with-email-domains/has-users-outside-org-with-email-domains.query';

@Injectable()
export class ConfigureOrgSsoConnectionUseCase {
  private readonly logger = new Logger(ConfigureOrgSsoConnectionUseCase.name);

  constructor(
    private readonly repository: OrgSsoConnectionsRepository,
    private readonly findOrgById: FindOrgByIdUseCase,
    private readonly domainAccounts: HasUsersOutsideOrgWithEmailDomainsUseCase,
  ) {}

  @HandleUnexpectedErrors(UnexpectedSsoError)
  async execute(
    command: ConfigureOrgSsoConnectionCommand,
  ): Promise<OrgSsoConnection> {
    const input = this.normalizeConfiguration(command);
    this.logger.log(
      { orgId: command.orgId, domainCount: input.emailDomains.length },
      'Configuring organization SSO connection',
    );
    await this.findOrgById.execute(new FindOrgByIdQuery(command.orgId));
    const [existingState, domainOwnerOrgIds] = await Promise.all([
      this.repository.findByOrgIdWithDomainState(command.orgId),
      this.repository.findOwnerOrgIdsByEmailDomains(input.emailDomains),
    ]);
    const existing = existingState?.connection ?? null;
    this.assertDomainsAvailable(command.orgId, domainOwnerOrgIds);
    const routing = resolveSsoRouting(existing, input);
    const current = this.currentConfiguration(existingState, routing);
    if (current) return current;
    existing?.assertCanReconfigure(routing);
    await this.assertNoForeignAccounts(existing, routing);
    const now = new Date();
    const connection = existing
      ? existing.reconfigure(routing, now)
      : OrgSsoConnection.create(command.orgId, routing, now);
    return this.persistConfiguration(
      connection,
      existing,
      routing,
      this.requiresDomainRepair(existingState),
    );
  }

  private async assertNoForeignAccounts(
    existing: OrgSsoConnection | null,
    routing: SsoRouting,
  ): Promise<void> {
    if (
      existing &&
      !existing.localPasswordLoginEnabled &&
      (await this.domainAccounts.execute(
        new HasUsersOutsideOrgWithEmailDomainsQuery(
          existing.orgId,
          routing.emailDomains,
        ),
      ))
    )
      throw new SsoDomainAccountConflictError(existing.orgId);
  }

  private currentConfiguration(
    state: OrgSsoConnectionDomainState | null,
    routing: SsoRouting,
  ): OrgSsoConnection | null {
    if (!state?.hasCanonicalEmailDomains) return null;
    return state.connection.matchesRouting(routing) ? state.connection : null;
  }

  private requiresDomainRepair(
    state: OrgSsoConnectionDomainState | null,
  ): boolean {
    return state !== null && !state.hasCanonicalEmailDomains;
  }

  private async persistConfiguration(
    connection: OrgSsoConnection,
    existing: OrgSsoConnection | null,
    routing: SsoRouting,
    requiresDomainRepair: boolean,
  ): Promise<OrgSsoConnection> {
    if (!existing) return this.createConnection(connection);
    const updated = await this.updateConnection(connection, existing);
    return (
      updated ??
      this.handleConcurrentChange(
        connection.orgId,
        routing,
        requiresDomainRepair,
      )
    );
  }

  private async createConnection(
    connection: OrgSsoConnection,
  ): Promise<OrgSsoConnection> {
    try {
      return await this.repository.save(connection);
    } catch (error: unknown) {
      if (!(error instanceof SsoConnectionUniqueConstraintError)) throw error;
      const currentState = await this.repository.findByOrgIdWithDomainState(
        connection.orgId,
      );
      if (currentState?.connection.matchesRouting(connection.routing)) {
        return this.resolveConcurrentCreate(currentState, connection);
      }
      throw new SsoConnectionConflictError(
        currentState ? 'orgId' : error.field,
      );
    }
  }

  private async resolveConcurrentCreate(
    observed: OrgSsoConnectionDomainState,
    expected: OrgSsoConnection,
  ): Promise<OrgSsoConnection> {
    const current = observed.connection;
    if (observed.hasCanonicalEmailDomains) return current;
    if (current.enabled) {
      throw new SsoConnectionMustBeDisabledError(current.orgId);
    }
    const repaired = await this.updateConnection(current, current);
    return (
      repaired ??
      this.handleConcurrentChange(current.orgId, expected.routing, true)
    );
  }

  private async updateConnection(
    connection: OrgSsoConnection,
    expected: OrgSsoConnection,
  ): Promise<OrgSsoConnection | null> {
    try {
      return await this.persistUpdate(connection, expected);
    } catch (error: unknown) {
      if (error instanceof SsoConnectionUniqueConstraintError) {
        throw new SsoConnectionConflictError(error.field);
      }
      throw error;
    }
  }

  @Transactional()
  private persistUpdate(
    connection: OrgSsoConnection,
    expected: OrgSsoConnection,
  ): Promise<OrgSsoConnection | null> {
    return this.repository.updateConfigurationIfUnchanged(connection, expected);
  }

  private async handleConcurrentChange(
    orgId: ConfigureOrgSsoConnectionCommand['orgId'],
    routing: SsoRouting,
    requiresDomainRepair: boolean,
  ): Promise<OrgSsoConnection> {
    const currentState =
      await this.repository.findByOrgIdWithDomainState(orgId);
    if (!currentState) throw new SsoConnectionNotFoundError(orgId);
    if (
      currentState.connection.matchesRouting(routing) &&
      (!requiresDomainRepair || currentState.hasCanonicalEmailDomains)
    ) {
      return currentState.connection;
    }
    throw new SsoConnectionChangedError(orgId);
  }

  private normalizeConfiguration(
    command: ConfigureOrgSsoConnectionCommand,
  ): RequestedSsoRouting {
    try {
      return {
        emailDomains: normalizeEmailDomains(command.emailDomains),
        zitadelOrgId: normalizeZitadelOrgId(command.zitadelOrgId),
        zitadelIdpId:
          command.zitadelIdpId === null || command.zitadelIdpId === undefined
            ? command.zitadelIdpId
            : normalizeZitadelIdpId(command.zitadelIdpId),
      };
    } catch (error: unknown) {
      if (error instanceof InvalidSsoConnectionValueError) {
        throw new InvalidSsoConfigurationError(error.field);
      }
      throw error;
    }
  }

  private assertDomainsAvailable(
    orgId: ConfigureOrgSsoConnectionCommand['orgId'],
    domainOwnerOrgIds: ConfigureOrgSsoConnectionCommand['orgId'][],
  ): void {
    if (domainOwnerOrgIds.some((ownerOrgId) => ownerOrgId !== orgId)) {
      throw new SsoConnectionConflictError('emailDomains');
    }
  }
}
