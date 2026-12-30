import { Injectable } from '@nestjs/common';
import type { UUID } from 'crypto';
import { FeatureFlag } from 'src/config/feature-flag';
import { RemoteEnvironmentsDisabledError } from 'src/domain/environments/application/environment-runner.errors';
import { ResolveFeatureFlagsQuery } from 'src/iam/feature-flags/application/use-cases/resolve-feature-flags/resolve-feature-flags.query';
import { ResolveFeatureFlagsUseCase } from 'src/iam/feature-flags/application/use-cases/resolve-feature-flags/resolve-feature-flags.use-case';
import { AssertCachedOrgActiveUseCase } from 'src/iam/orgs/application/use-cases/assert-cached-org-active/assert-cached-org-active.use-case';

/**
 * Runner requests carry no signed-in user, so the organization's state and
 * its feature flag are checked once the environment, and with it the
 * organization, is known.
 */
@Injectable()
export class EnvironmentRunnerAccessService {
  constructor(
    private readonly resolveFeatureFlagsUseCase: ResolveFeatureFlagsUseCase,
    private readonly assertCachedOrgActiveUseCase: AssertCachedOrgActiveUseCase,
  ) {}

  async assertAllowed(orgId: UUID): Promise<void> {
    const flags = await this.resolveFeatureFlagsUseCase.execute(
      new ResolveFeatureFlagsQuery(orgId),
    );
    if (!flags[FeatureFlag.RemoteEnvironments].enabled) {
      throw new RemoteEnvironmentsDisabledError();
    }
    await this.assertCachedOrgActiveUseCase.execute({ orgId });
  }
}
