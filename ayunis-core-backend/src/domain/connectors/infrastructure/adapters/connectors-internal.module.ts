import { Module } from '@nestjs/common';
import { ConnectorCredentialEncryptionPort } from 'src/domain/connectors/application/ports/connector-credential-encryption.port';
import { ConnectorSyncAdapterRegistry } from 'src/domain/connectors/application/services/connector-sync-adapter.registry';
import { ConnectorCredentialEncryptionService } from 'src/domain/connectors/infrastructure/adapters/encryption/connector-credential-encryption.service';
import { LocalConnectorsRepositoryModule } from 'src/domain/connectors/infrastructure/persistence/local/local-connectors-repository.module';

/**
 * The connectors' persistence, credential encryption and adapter registry,
 * for the core and the providers only: `ConnectorsModule` does not export
 * it, so other modules never read or decrypt credentials themselves.
 */
@Module({
  imports: [LocalConnectorsRepositoryModule],
  providers: [
    {
      provide: ConnectorCredentialEncryptionPort,
      useClass: ConnectorCredentialEncryptionService,
    },
    {
      provide: ConnectorSyncAdapterRegistry,
      useFactory: () => new ConnectorSyncAdapterRegistry(),
    },
  ],
  exports: [
    LocalConnectorsRepositoryModule,
    ConnectorCredentialEncryptionPort,
    ConnectorSyncAdapterRegistry,
  ],
})
export class ConnectorsInternalModule {}
