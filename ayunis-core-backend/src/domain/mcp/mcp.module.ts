import { McpConnectionObservationRecord } from './infrastructure/persistence/postgres/schema/mcp-connection-observation.record';
import { McpConnectionObservationRepository } from './infrastructure/persistence/postgres/mcp-connection-observation.repository';
import { McpConnectionObservationRepositoryPort } from './application/ports/mcp-connection-observation.repository.port';
import { McpConnectionHealthService } from './application/services/mcp-connection-health.service';
import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { McpCredentialEncryptionPort } from './application/ports/mcp-credential-encryption.port';
import { McpCredentialEncryptionService } from 'src/domain/mcp/infrastructure/adapters/encryption/mcp-credential-encryption.service';
import { McpClientPort } from './application/ports/mcp-client.port';
import { McpCapabilityCacheService } from './application/services/mcp-capability-cache.service';
import { McpSdkClientAdapter } from 'src/domain/mcp/infrastructure/adapters/clients/mcp-sdk-client.adapter';
import { McpClientPoolService } from 'src/domain/mcp/infrastructure/adapters/clients/mcp-client-pool.service';
import { McpClientService } from './application/services/mcp-client.service';
import { McpConfigService } from './application/services/mcp-config.service';
import { ConnectionValidationService } from './application/services/connection-validation.service';
import { PredefinedMcpIntegrationRegistry } from 'src/domain/mcp/application/services/predefined-mcp-integration-registry.service';
import { McpIntegrationsRepositoryPort } from './application/ports/mcp-integrations.repository.port';
import { McpIntegrationsRepository } from './infrastructure/persistence/postgres/mcp-integrations.repository';
import { McpIntegrationUserConfigRepositoryPort } from './application/ports/mcp-integration-user-config.repository.port';
import { McpIntegrationUserConfigRepository } from './infrastructure/persistence/postgres/mcp-integration-user-config.repository';
import { BearerMcpIntegrationAuthRecord } from 'src/domain/mcp/infrastructure/persistence/postgres/schema/bearer-mcp-integration-auth.record';
import { CustomHeaderMcpIntegrationAuthRecord } from 'src/domain/mcp/infrastructure/persistence/postgres/schema/custom-header-mcp-integration-auth.record';
import { CustomMcpIntegrationRecord } from 'src/domain/mcp/infrastructure/persistence/postgres/schema/custom-mcp-integration.record';
import { MarketplaceMcpIntegrationRecord } from 'src/domain/mcp/infrastructure/persistence/postgres/schema/marketplace-mcp-integration.record';
import { McpIntegrationAuthRecord } from 'src/domain/mcp/infrastructure/persistence/postgres/schema/mcp-integration-auth.record';
import { McpIntegrationRecord } from 'src/domain/mcp/infrastructure/persistence/postgres/schema/mcp-integration.record';
import { McpIntegrationUserConfigRecord } from 'src/domain/mcp/infrastructure/persistence/postgres/schema/mcp-integration-user-config.record';
import { NoAuthMcpIntegrationAuthRecord } from 'src/domain/mcp/infrastructure/persistence/postgres/schema/no-auth-mcp-integration-auth.record';
import { OAuthMcpIntegrationAuthRecord } from 'src/domain/mcp/infrastructure/persistence/postgres/schema/oauth-mcp-integration-auth.record';
import { PredefinedMcpIntegrationRecord } from 'src/domain/mcp/infrastructure/persistence/postgres/schema/predefined-mcp-integration.record';
import { McpIntegrationMapper } from './infrastructure/persistence/postgres/mappers/mcp-integration.mapper';
import { McpIntegrationFactory } from 'src/domain/mcp/domain/mcp-integration.factory';
import { McpIntegrationAuthFactory } from 'src/domain/mcp/domain/auth/mcp-integration-auth.factory';
import { SourcesModule } from 'src/domain/sources/sources.module';
import { MarketplaceModule } from 'src/domain/marketplace/marketplace.module';
import { NotificationsModule } from 'src/domain/notifications/notifications.module';
import { UsersModule } from 'src/iam/users/users.module';
import { McpIntegrationAddedNotifier } from './application/services/mcp-integration-added-notifier.service';

// Use Cases
import { CreateMcpIntegrationUseCase } from './application/use-cases/create-mcp-integration/create-mcp-integration.use-case';
import { InstallMarketplaceIntegrationUseCase } from './application/use-cases/install-marketplace-integration/install-marketplace-integration.use-case';
import { DeleteUserMcpConfigUseCase } from './application/use-cases/delete-user-mcp-config/delete-user-mcp-config.use-case';
import { AuthorizeMcpOAuthUseCase } from './application/use-cases/authorize-mcp-oauth/authorize-mcp-oauth.use-case';
import { CompleteMcpOAuthUseCase } from './application/use-cases/complete-mcp-oauth/complete-mcp-oauth.use-case';
import { DisconnectMcpOAuthUseCase } from './application/use-cases/disconnect-mcp-oauth/disconnect-mcp-oauth.use-case';
import { IsMcpOAuthClientConfiguredUseCase } from './application/use-cases/is-mcp-oauth-client-configured/is-mcp-oauth-client-configured.use-case';
import { SetUserMcpConfigUseCase } from './application/use-cases/set-user-mcp-config/set-user-mcp-config.use-case';
import { GetUserMcpConfigUseCase } from './application/use-cases/get-user-mcp-config/get-user-mcp-config.use-case';
import { GetMcpIntegrationUseCase } from './application/use-cases/get-mcp-integration/get-mcp-integration.use-case';
import { GetMcpIntegrationsByIdsUseCase } from './application/use-cases/get-mcp-integrations-by-ids/get-mcp-integrations-by-ids.use-case';
import { FindMcpIntegrationUseCase } from './application/use-cases/find-mcp-integration/find-mcp-integration.use-case';
import { ListOrgMcpIntegrationsUseCase } from './application/use-cases/list-org-mcp-integrations/list-org-mcp-integrations.use-case';
import { ListAvailableMcpIntegrationsUseCase } from './application/use-cases/list-available-mcp-integrations/list-available-mcp-integrations.use-case';
import { UpdateMcpIntegrationUseCase } from './application/use-cases/update-mcp-integration/update-mcp-integration.use-case';
import { DeleteMcpIntegrationUseCase } from './application/use-cases/delete-mcp-integration/delete-mcp-integration.use-case';
import { EnableMcpIntegrationUseCase } from './application/use-cases/enable-mcp-integration/enable-mcp-integration.use-case';
import { DisableMcpIntegrationUseCase } from './application/use-cases/disable-mcp-integration/disable-mcp-integration.use-case';
import { ValidateMcpIntegrationUseCase } from './application/use-cases/validate-mcp-integration/validate-mcp-integration.use-case';
import { ListPredefinedMcpIntegrationConfigsUseCase } from './application/use-cases/list-predefined-mcp-integration-configs/list-predefined-mcp-integration-configs.use-case';
import { RetrieveMcpResourceUseCase } from './application/use-cases/retrieve-mcp-resource/retrieve-mcp-resource.use-case';
import { DiscoverMcpCapabilitiesUseCase } from './application/use-cases/discover-mcp-capabilities/discover-mcp-capabilities.use-case';
import { ExecuteMcpToolUseCase } from './application/use-cases/execute-mcp-tool/execute-mcp-tool.use-case';
import { GetMcpPromptUseCase } from './application/use-cases/get-mcp-prompt/get-mcp-prompt.use-case';
import { ValidateIntegrationAccessService } from './application/services/validate-integration-access.service';
import { McpOAuthClientRegistrationRepositoryPort } from './application/ports/mcp-oauth-client-registration.repository.port';
import { McpOAuthPendingSessionRepositoryPort } from './application/ports/mcp-oauth-pending-session.repository.port';
import { McpOAuthUserTokenRepositoryPort } from './application/ports/mcp-oauth-user-token.repository.port';
import { McpOAuthClientRegistrationRepository } from './infrastructure/persistence/postgres/mcp-oauth-client-registration.repository';
import { McpOAuthPendingSessionRepository } from './infrastructure/persistence/postgres/mcp-oauth-pending-session.repository';
import { McpOAuthUserTokenRepository } from './infrastructure/persistence/postgres/mcp-oauth-user-token.repository';
import { McpOAuthClientRegistrationRecord } from 'src/domain/mcp/infrastructure/persistence/postgres/schema/mcp-oauth-client-registration.record';
import { McpOAuthPendingSessionRecord } from 'src/domain/mcp/infrastructure/persistence/postgres/schema/mcp-oauth-pending-session.record';
import { McpOAuthUserTokenRecord } from 'src/domain/mcp/infrastructure/persistence/postgres/schema/mcp-oauth-user-token.record';
import { McpToolAllowanceRecord } from 'src/domain/mcp/infrastructure/persistence/postgres/schema/mcp-tool-allowance.record';
import { McpToolAllowanceRepositoryPort } from './application/ports/mcp-tool-allowance.repository.port';
import { McpToolAllowanceRepository } from './infrastructure/persistence/postgres/mcp-tool-allowance.repository';
import { AllowMcpToolUseCase } from './application/use-cases/allow-mcp-tool/allow-mcp-tool.use-case';
import { ListMcpToolAllowancesUseCase } from './application/use-cases/list-mcp-tool-allowances/list-mcp-tool-allowances.use-case';
import { RemoveMcpToolAllowanceUseCase } from './application/use-cases/remove-mcp-tool-allowance/remove-mcp-tool-allowance.use-case';
import { FindMcpToolAllowancesUseCase } from './application/use-cases/find-mcp-tool-allowances/find-mcp-tool-allowances.use-case';

// Controller and Mappers
import { McpIntegrationsController } from './presenters/http/mcp-integrations.controller';
import { McpIntegrationDtoMapper } from './presenters/http/mappers/mcp-integration-dto.mapper';
import { PredefinedConfigDtoMapper } from './presenters/http/mappers/predefined-config-dto.mapper';
import { McpOAuthClientConfigurationService } from './application/services/mcp-oauth-client-configuration.service';
import { McpOAuthMetadataController } from './presenters/http/mcp-oauth-metadata.controller';
import { McpOAuthProviderFactory } from 'src/domain/mcp/infrastructure/adapters/clients/mcp-oauth-provider.factory';
import { McpOAuthAuthorizationService } from './application/services/mcp-oauth-authorization.service';
import { McpOAuthFetchPort } from './application/ports/mcp-oauth-fetch.port';
import { McpOAuthProviderFactoryPort } from './application/ports/mcp-oauth-provider-factory.port';
import { McpOAuthFetchService } from 'src/domain/mcp/infrastructure/adapters/clients/mcp-oauth-fetch.service';
import { McpIntegrationResponseMapper } from './presenters/http/mappers/mcp-integration-response.mapper';
import { McpToolAllowancesController } from './presenters/http/mcp-tool-allowances.controller';
import { McpToolAllowanceResponseMapper } from './presenters/http/mappers/mcp-tool-allowance-response.mapper';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      McpConnectionObservationRecord,
      McpIntegrationRecord,
      CustomMcpIntegrationRecord,
      PredefinedMcpIntegrationRecord,
      MarketplaceMcpIntegrationRecord,
      McpIntegrationAuthRecord,
      NoAuthMcpIntegrationAuthRecord,
      BearerMcpIntegrationAuthRecord,
      CustomHeaderMcpIntegrationAuthRecord,
      OAuthMcpIntegrationAuthRecord,
      McpIntegrationUserConfigRecord,
      McpOAuthClientRegistrationRecord,
      McpOAuthUserTokenRecord,
      McpOAuthPendingSessionRecord,
      McpToolAllowanceRecord,
    ]),
    SourcesModule, // Import sources module for CreateDataSourceUseCase
    MarketplaceModule,
    NotificationsModule,
    UsersModule,
  ],
  controllers: [
    McpIntegrationsController,
    McpOAuthMetadataController,
    McpToolAllowancesController,
  ],
  providers: [
    McpConnectionHealthService,
    McpIntegrationAddedNotifier,
    {
      provide: McpConnectionObservationRepositoryPort,
      useClass: McpConnectionObservationRepository,
    },
    {
      provide: McpCredentialEncryptionPort,
      useClass: McpCredentialEncryptionService,
    },
    McpClientPoolService,
    {
      provide: McpClientPort,
      useClass: McpSdkClientAdapter,
    },
    {
      provide: McpIntegrationsRepositoryPort,
      useClass: McpIntegrationsRepository,
    },
    {
      provide: McpIntegrationUserConfigRepositoryPort,
      useClass: McpIntegrationUserConfigRepository,
    },
    {
      provide: McpOAuthClientRegistrationRepositoryPort,
      useClass: McpOAuthClientRegistrationRepository,
    },
    {
      provide: McpOAuthUserTokenRepositoryPort,
      useClass: McpOAuthUserTokenRepository,
    },
    {
      provide: McpOAuthPendingSessionRepositoryPort,
      useClass: McpOAuthPendingSessionRepository,
    },
    {
      provide: McpOAuthFetchPort,
      useClass: McpOAuthFetchService,
    },
    {
      provide: McpToolAllowanceRepositoryPort,
      useClass: McpToolAllowanceRepository,
    },
    McpIntegrationMapper,
    McpIntegrationFactory,
    McpIntegrationAuthFactory,
    McpClientService,
    McpCapabilityCacheService,
    McpConfigService,
    ConnectionValidationService,
    PredefinedMcpIntegrationRegistry,
    ValidateIntegrationAccessService,
    McpOAuthClientConfigurationService,
    McpOAuthProviderFactory,
    {
      provide: McpOAuthProviderFactoryPort,
      useExisting: McpOAuthProviderFactory,
    },
    McpOAuthAuthorizationService,
    // Use Cases
    CreateMcpIntegrationUseCase,
    GetMcpIntegrationUseCase,
    GetMcpIntegrationsByIdsUseCase,
    FindMcpIntegrationUseCase,
    ListOrgMcpIntegrationsUseCase,
    ListAvailableMcpIntegrationsUseCase,
    UpdateMcpIntegrationUseCase,
    DeleteMcpIntegrationUseCase,
    EnableMcpIntegrationUseCase,
    DisableMcpIntegrationUseCase,
    ValidateMcpIntegrationUseCase,
    ListPredefinedMcpIntegrationConfigsUseCase,
    RetrieveMcpResourceUseCase,
    DiscoverMcpCapabilitiesUseCase,
    ExecuteMcpToolUseCase,
    GetMcpPromptUseCase,
    InstallMarketplaceIntegrationUseCase,
    SetUserMcpConfigUseCase,
    DeleteUserMcpConfigUseCase,
    GetUserMcpConfigUseCase,
    AllowMcpToolUseCase,
    ListMcpToolAllowancesUseCase,
    RemoveMcpToolAllowanceUseCase,
    FindMcpToolAllowancesUseCase,
    AuthorizeMcpOAuthUseCase,
    CompleteMcpOAuthUseCase,
    DisconnectMcpOAuthUseCase,
    IsMcpOAuthClientConfiguredUseCase,
    // Mappers
    McpIntegrationDtoMapper,
    McpIntegrationResponseMapper,
    PredefinedConfigDtoMapper,
    McpToolAllowanceResponseMapper,
  ],
  exports: [
    RetrieveMcpResourceUseCase,
    DiscoverMcpCapabilitiesUseCase,
    ListAvailableMcpIntegrationsUseCase,
    ExecuteMcpToolUseCase,
    GetMcpPromptUseCase,
    GetMcpIntegrationsByIdsUseCase,
    FindMcpIntegrationUseCase,
    AllowMcpToolUseCase,
    FindMcpToolAllowancesUseCase,
  ],
})
export class McpModule {}
