import type { UUID } from 'crypto';
import type { ResolveFeatureFlagsQuery } from 'src/iam/feature-flags/application/use-cases/resolve-feature-flags/resolve-feature-flags.query';
import type { ResolveFeatureFlagsUseCase } from 'src/iam/feature-flags/application/use-cases/resolve-feature-flags/resolve-feature-flags.use-case';
import type { ResolvedFeatureFlags } from 'src/iam/feature-flags/domain/feature-flag-resolution';
import {
  SETTABLE_FEATURE_FLAGS,
  type SettableFeatureFlag,
} from 'src/iam/feature-flags/domain/settable-feature-flag';
import { FeatureFlagSource } from 'src/iam/feature-flags/domain/value-objects/feature-flag-source.enum';

/**
 * A resolver that switches on, per org, only the listed flags. A query
 * without an org resolves for `contextOrgId`, the org of the request or job
 * context; without one it fails, as the real resolver does outside a context.
 */
export function createResolveFeatureFlagsUseCase(
  enabledByOrg: Partial<Record<UUID, readonly SettableFeatureFlag[]>>,
  { contextOrgId }: { contextOrgId?: UUID } = {},
): ResolveFeatureFlagsUseCase {
  return {
    execute: jest.fn((query?: ResolveFeatureFlagsQuery) => {
      const orgId = query?.orgId ?? contextOrgId;
      if (!orgId) {
        return Promise.reject(new Error('No org to resolve the flags for'));
      }
      const enabled = new Set(enabledByOrg[orgId] ?? []);
      return Promise.resolve(
        Object.fromEntries(
          SETTABLE_FEATURE_FLAGS.map((flag) => [
            flag,
            enabled.has(flag)
              ? { enabled: true, source: FeatureFlagSource.ORG }
              : { enabled: false, source: FeatureFlagSource.DEFAULT },
          ]),
        ) as ResolvedFeatureFlags,
      );
    }),
  } as unknown as ResolveFeatureFlagsUseCase;
}

/** Every settable flag off except the listed ones. */
export function settableFeatureFlagStates(
  enabled: readonly SettableFeatureFlag[] = [],
): Record<SettableFeatureFlag, boolean> {
  return Object.fromEntries(
    SETTABLE_FEATURE_FLAGS.map((flag) => [flag, enabled.includes(flag)]),
  ) as Record<SettableFeatureFlag, boolean>;
}
