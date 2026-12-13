import type { UUID } from 'crypto';
import { FeatureFlag } from 'src/config/features.config';
import {
  createSyncHarness,
  ORG_ID,
} from 'src/domain/knowledge-base-sync/application/testing/knowledge-base-sync.fixtures';
import { providersFor } from 'src/domain/knowledge-base-sync/application/testing/enabled-sync-providers.fixtures';
import type { SettableFeatureFlag } from 'src/iam/feature-flags/domain/settable-feature-flag';
import { NextSyncedFileBatchQuery } from './next-synced-file-batch.query';

describe('NextSyncedFileBatchUseCase', () => {
  it('feeds no more files of a location once connectors are switched off for its org, and feeds them again once switched back on', async () => {
    const enabledByOrg: Partial<Record<UUID, SettableFeatureFlag[]>> = {
      [ORG_ID]: [FeatureFlag.Connectors],
    };
    const harness = createSyncHarness({
      providers: providersFor(enabledByOrg),
    });
    harness.system.add('Hundesteuer.pdf');
    harness.system.add('Zweitwohnungsteuer.pdf');
    await harness.syncLocation.execute({ locationId: harness.location.id });
    const nextBatch = () =>
      harness.nextBatch.execute(
        new NextSyncedFileBatchQuery(harness.location.id, null),
      );

    enabledByOrg[ORG_ID] = [];

    expect(await nextBatch()).toEqual([]);

    enabledByOrg[ORG_ID] = [FeatureFlag.Connectors];

    expect(await nextBatch()).toHaveLength(2);
  });
});
