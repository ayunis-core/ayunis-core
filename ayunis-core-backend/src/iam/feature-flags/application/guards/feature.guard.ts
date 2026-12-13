import {
  applyDecorators,
  CanActivate,
  ExecutionContext,
  Inject,
  Injectable,
  NotFoundException,
  SetMetadata,
  UseGuards,
} from '@nestjs/common';
import type { ConfigType } from '@nestjs/config';
import { Reflector } from '@nestjs/core';
import type { UUID } from 'crypto';
import type { Request } from 'express';
import { featuresConfig, type FeatureFlag } from 'src/config/features.config';
import { ResolveFeatureFlagsQuery } from 'src/iam/feature-flags/application/use-cases/resolve-feature-flags/resolve-feature-flags.query';
import { ResolveFeatureFlagsUseCase } from 'src/iam/feature-flags/application/use-cases/resolve-feature-flags/resolve-feature-flags.use-case';
import { isSettableFeatureFlag } from 'src/iam/feature-flags/domain/settable-feature-flag';

export const FEATURE_KEY = 'feature';

/**
 * Answers 404 unless the flag is on for the request user's org. The module
 * of a gated controller imports FeatureFlagsModule.
 */
export const RequireFeature = (flag: FeatureFlag) =>
  applyDecorators(SetMetadata(FEATURE_KEY, flag), UseGuards(FeatureGuard));

@Injectable()
export class FeatureGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly resolveFeatureFlagsUseCase: ResolveFeatureFlagsUseCase,
    @Inject(featuresConfig.KEY)
    private readonly features: ConfigType<typeof featuresConfig>,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const flag = this.reflector.getAllAndOverride<FeatureFlag | undefined>(
      FEATURE_KEY,
      [context.getHandler(), context.getClass()],
    );
    if (!flag) {
      return true;
    }

    // Guards run before the interceptor that fills the request context, so
    // the org comes from the authenticated principal.
    const { user } = context
      .switchToHttp()
      .getRequest<Request & { user?: { orgId?: UUID } }>();
    if (!user?.orgId || !(await this.isEnabled(flag, user.orgId))) {
      throw new NotFoundException();
    }

    return true;
  }

  private async isEnabled(flag: FeatureFlag, orgId: UUID): Promise<boolean> {
    if (!isSettableFeatureFlag(flag)) {
      return this.features[flag];
    }
    const flags = await this.resolveFeatureFlagsUseCase.execute(
      new ResolveFeatureFlagsQuery(orgId),
    );
    return flags[flag].enabled;
  }
}
