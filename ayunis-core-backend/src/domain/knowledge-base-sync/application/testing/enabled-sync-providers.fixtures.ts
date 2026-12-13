import type { UUID } from 'crypto';
import { EnabledSyncProviders } from 'src/domain/knowledge-base-sync/application/services/enabled-sync-providers.service';
import { createResolveFeatureFlagsUseCase } from 'src/iam/feature-flags/application/testing/feature-flags.fixtures';
import type { ServerAllowsFeatureUseCase } from 'src/iam/feature-flags/application/use-cases/server-allows-feature/server-allows-feature.use-case';
import type { SettableFeatureFlag } from 'src/iam/feature-flags/domain/settable-feature-flag';

/**
 * The flags on per organization, read at every check, so a test switches
 * one on or off by changing `enabledByOrg`. Server config leaves every flag
 * to the organizations unless `serverAllows` is false.
 */
export function providersFor(
  enabledByOrg: Partial<Record<UUID, readonly SettableFeatureFlag[]>>,
  { serverAllows = true }: { serverAllows?: boolean } = {},
): EnabledSyncProviders {
  return new EnabledSyncProviders(
    createResolveFeatureFlagsUseCase(enabledByOrg),
    {
      execute: () => serverAllows,
    } as unknown as ServerAllowsFeatureUseCase,
  );
}
