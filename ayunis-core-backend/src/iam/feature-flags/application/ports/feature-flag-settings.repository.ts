import type { UUID } from 'crypto';
import type { FeatureFlagSettings } from 'src/iam/feature-flags/domain/feature-flag-settings';

export abstract class FeatureFlagSettingsRepository {
  /** The platform settings and the org's own settings, read in one query. */
  abstract findForOrg(orgId: UUID): Promise<FeatureFlagSettings>;
}
