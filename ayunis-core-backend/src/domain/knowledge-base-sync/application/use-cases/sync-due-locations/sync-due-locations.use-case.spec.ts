import { FeatureFlag } from 'src/config/features.config';
import type { SyncRunRequest } from 'src/domain/knowledge-base-sync/application/ports/sync-runs.port';
import {
  CONNECTOR_ID,
  InMemorySyncedLocationsRepository,
  KNOWLEDGE_BASE_ID,
  ORG_ID,
} from 'src/domain/knowledge-base-sync/application/testing/knowledge-base-sync.fixtures';
import { providersFor } from 'src/domain/knowledge-base-sync/application/testing/enabled-sync-providers.fixtures';
import { ConnectorSyncedLocation } from 'src/domain/knowledge-base-sync/domain/connector-synced-location.entity';
import { SyncDueLocationsCommand } from './sync-due-locations.command';
import { SyncDueLocationsUseCase } from './sync-due-locations.use-case';

describe('SyncDueLocationsUseCase', () => {
  it('leaves connector locations due while server config switches connectors off, also those of an org that switched them on', async () => {
    const repository = new InMemorySyncedLocationsRepository();
    const location = new ConnectorSyncedLocation({
      orgId: ORG_ID,
      knowledgeBaseId: KNOWLEDGE_BASE_ID,
      connectorId: CONNECTOR_ID,
      location: 'https://municipality.sharepoint.com/sites/bauamt/Dokumente',
      nextSyncAt: new Date(Date.now() - 60_000),
    });
    await repository.create(location);
    const queued: SyncRunRequest[] = [];

    const claimed = await new SyncDueLocationsUseCase(
      repository,
      {
        enqueue: (runs: SyncRunRequest[]) => {
          queued.push(...runs);
          return Promise.resolve();
        },
      } as never,
      providersFor(
        { [ORG_ID]: [FeatureFlag.Connectors] },
        { serverAllows: false },
      ),
    ).execute(new SyncDueLocationsCommand(new Date()));

    expect(claimed).toBe(0);
    expect(queued).toEqual([]);
    expect(repository.locations.get(location.id)?.nextSyncAt).toEqual(
      location.nextSyncAt,
    );
  });
});
