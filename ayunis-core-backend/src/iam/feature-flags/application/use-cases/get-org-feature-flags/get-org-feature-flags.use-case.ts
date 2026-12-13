import { Inject, Injectable, Logger } from '@nestjs/common';
import type { ConfigType } from '@nestjs/config';
import { HandleUnexpectedErrors } from 'src/common/decorators/handle-unexpected-errors.decorator';
import { settableFeaturesConfig } from 'src/config/features.config';
import {
  FeatureFlagOrgNotFoundError,
  UnexpectedFeatureFlagsError,
} from 'src/iam/feature-flags/application/feature-flags.errors';
import { FeatureFlagSettingsRepository } from 'src/iam/feature-flags/application/ports/feature-flag-settings.repository.port';
import { resolveFeatureFlag } from 'src/iam/feature-flags/domain/feature-flag-resolution';
import type { OrgFeatureFlagState } from 'src/iam/feature-flags/domain/org-feature-flag-state';
import { SETTABLE_FEATURE_FLAGS } from 'src/iam/feature-flags/domain/settable-feature-flag';
import { GetOrgFeatureFlagsQuery } from './get-org-feature-flags.query';

@Injectable()
export class GetOrgFeatureFlagsUseCase {
  private readonly logger = new Logger(GetOrgFeatureFlagsUseCase.name);

  constructor(
    private readonly repository: FeatureFlagSettingsRepository,
    @Inject(settableFeaturesConfig.KEY)
    private readonly config: ConfigType<typeof settableFeaturesConfig>,
  ) {}

  @HandleUnexpectedErrors(UnexpectedFeatureFlagsError)
  async execute(
    query: GetOrgFeatureFlagsQuery,
  ): Promise<OrgFeatureFlagState[]> {
    this.logger.log(
      { orgId: query.orgId },
      'Getting the feature flags of an org',
    );
    if (!(await this.repository.orgExists(query.orgId))) {
      throw new FeatureFlagOrgNotFoundError(query.orgId);
    }
    const settings = await this.repository.findForOrg(query.orgId);
    return SETTABLE_FEATURE_FLAGS.map((flag) => {
      const { server, builtInDefault } = this.config[flag];
      const platform = settings.platform[flag] ?? null;
      const org = settings.org[flag] ?? null;
      return {
        flag,
        server,
        platform,
        org,
        ...resolveFeatureFlag({ server, org, platform, builtInDefault }),
      };
    });
  }
}
