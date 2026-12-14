import type { UUID } from 'crypto';
import type {
  FeatureFlagSettings,
  FeatureFlagSettingValues,
} from 'src/iam/feature-flags/domain/feature-flag-settings';
import type { SettableFeatureFlag } from 'src/iam/feature-flags/domain/settable-feature-flag';

export abstract class FeatureFlagSettingsRepository {
  /** The platform settings and the org's own settings, read in one query. */
  abstract findForOrg(orgId: UUID): Promise<FeatureFlagSettings>;

  abstract findPlatform(): Promise<FeatureFlagSettingValues>;

  /** `null` removes the platform setting, so the flag is no longer set there. */
  abstract setPlatform(
    flag: SettableFeatureFlag,
    enabled: boolean | null,
  ): Promise<void>;

  abstract orgExists(orgId: UUID): Promise<boolean>;

  /**
   * `null` removes the org setting, so the org inherits the platform
   * setting. False when the org doesn't exist.
   */
  abstract setOrg(
    orgId: UUID,
    flag: SettableFeatureFlag,
    enabled: boolean | null,
  ): Promise<boolean>;
}
