import type { UUID } from 'crypto';
import type { SettableFeatureFlag } from 'src/iam/feature-flags/domain/settable-feature-flag';

export class SetOrgFeatureFlagCommand {
  /** `enabled: null` resets the flag to Inherit. */
  constructor(
    readonly orgId: UUID,
    readonly flag: SettableFeatureFlag,
    readonly enabled: boolean | null,
  ) {}
}
