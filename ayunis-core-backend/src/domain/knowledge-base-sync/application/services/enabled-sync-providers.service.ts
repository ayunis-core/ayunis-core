import type { UUID } from 'crypto';
import { Injectable } from '@nestjs/common';
import { FeatureFlag } from 'src/config/features.config';
import { SyncedLocationProvider } from 'src/domain/knowledge-base-sync/domain/synced-location-provider.enum';
import { ResolveFeatureFlagsQuery } from 'src/iam/feature-flags/application/use-cases/resolve-feature-flags/resolve-feature-flags.query';
import { ResolveFeatureFlagsUseCase } from 'src/iam/feature-flags/application/use-cases/resolve-feature-flags/resolve-feature-flags.use-case';
import { ServerAllowsFeatureUseCase } from 'src/iam/feature-flags/application/use-cases/server-allows-feature/server-allows-feature.use-case';
import type { SettableFeatureFlag } from 'src/iam/feature-flags/domain/settable-feature-flag';

/** The feature flag a provider's locations need; `null` for none. */
const PROVIDER_FLAGS: Record<
  SyncedLocationProvider,
  SettableFeatureFlag | null
> = {
  [SyncedLocationProvider.CONNECTOR]: FeatureFlag.Connectors,
  [SyncedLocationProvider.WEB]: null,
};

/**
 * The providers whose locations of an organization are listed, synced,
 * processed and can be added or synced now: those whose flag is on for that
 * organization. A location of a switched-off provider is left as it is: its
 * documents stay searchable as ordinary documents.
 */
@Injectable()
export class EnabledSyncProviders {
  constructor(
    private readonly resolveFeatureFlags: ResolveFeatureFlagsUseCase,
    private readonly serverAllowsFeature: ServerAllowsFeatureUseCase,
  ) {}

  async includes(
    provider: SyncedLocationProvider,
    orgId: UUID,
  ): Promise<boolean> {
    return (await this.forOrg(orgId)).includes(provider);
  }

  async forOrg(orgId: UUID): Promise<SyncedLocationProvider[]> {
    const flags = await this.resolveFeatureFlags.execute(
      new ResolveFeatureFlagsQuery(orgId),
    );
    return this.withFlags((flag) => flags[flag].enabled);
  }

  /**
   * The providers the sweep takes due locations of: those server config
   * leaves to the organizations. Each location's sync then checks its own
   * organization.
   */
  claimable(): SyncedLocationProvider[] {
    return this.withFlags((flag) => this.serverAllowsFeature.execute(flag));
  }

  private withFlags(
    enabled: (flag: SettableFeatureFlag) => boolean,
  ): SyncedLocationProvider[] {
    return Object.values(SyncedLocationProvider).filter((provider) => {
      const flag = PROVIDER_FLAGS[provider];
      return flag === null || enabled(flag);
    });
  }
}
