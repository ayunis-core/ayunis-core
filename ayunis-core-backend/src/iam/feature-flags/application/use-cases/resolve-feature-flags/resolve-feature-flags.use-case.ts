import { Inject, Injectable, Logger } from '@nestjs/common';
import type { ConfigType } from '@nestjs/config';
import { getRequiredOrgId } from 'src/common/context/required-context';
import { ContextService } from 'src/common/context/services/context.service';
import { HandleUnexpectedErrors } from 'src/common/decorators/handle-unexpected-errors.decorator';
import { settableFeaturesConfig } from 'src/config/features.config';
import { UnexpectedFeatureFlagsError } from 'src/iam/feature-flags/application/feature-flags.errors';
import { RequestScopedFeatureFlagSettingsService } from 'src/iam/feature-flags/application/services/request-scoped-feature-flag-settings.service';
import {
  resolveFeatureFlag,
  type ResolvedFeatureFlags,
} from 'src/iam/feature-flags/domain/feature-flag-resolution';
import { SETTABLE_FEATURE_FLAGS } from 'src/iam/feature-flags/domain/settable-feature-flag';
import { ResolveFeatureFlagsQuery } from './resolve-feature-flags.query';

@Injectable()
export class ResolveFeatureFlagsUseCase {
  private readonly logger = new Logger(ResolveFeatureFlagsUseCase.name);

  constructor(
    private readonly contextService: ContextService,
    private readonly settingsService: RequestScopedFeatureFlagSettingsService,
    @Inject(settableFeaturesConfig.KEY)
    private readonly config: ConfigType<typeof settableFeaturesConfig>,
  ) {}

  @HandleUnexpectedErrors(UnexpectedFeatureFlagsError)
  async execute(
    query: ResolveFeatureFlagsQuery = new ResolveFeatureFlagsQuery(),
  ): Promise<ResolvedFeatureFlags> {
    const orgId = query.orgId ?? getRequiredOrgId(this.contextService);
    this.logger.debug({ orgId }, 'Resolving feature flags');

    const settings = await this.settingsService.load(orgId);
    const entries = SETTABLE_FEATURE_FLAGS.map(
      (flag) =>
        [
          flag,
          resolveFeatureFlag({
            server: this.config[flag].server,
            org: settings.org[flag] ?? null,
            platform: settings.platform[flag] ?? null,
            builtInDefault: this.config[flag].builtInDefault,
          }),
        ] as const,
    );
    return Object.fromEntries(entries) as ResolvedFeatureFlags;
  }
}
