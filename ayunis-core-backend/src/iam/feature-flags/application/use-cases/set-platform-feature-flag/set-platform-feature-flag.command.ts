import type { SettableFeatureFlag } from 'src/iam/feature-flags/domain/settable-feature-flag';

export class SetPlatformFeatureFlagCommand {
  /** `enabled: null` resets the flag to Default. */
  constructor(
    readonly flag: SettableFeatureFlag,
    readonly enabled: boolean | null,
  ) {}
}
