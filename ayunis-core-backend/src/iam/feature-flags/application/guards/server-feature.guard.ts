import {
  applyDecorators,
  CanActivate,
  ExecutionContext,
  Injectable,
  NotFoundException,
  SetMetadata,
  UseGuards,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { ServerAllowsFeatureUseCase } from 'src/iam/feature-flags/application/use-cases/server-allows-feature/server-allows-feature.use-case';
import type { SettableFeatureFlag } from 'src/iam/feature-flags/domain/settable-feature-flag';

const SERVER_FEATURE_KEY = 'serverFeature';

/**
 * For routes that serve no particular org: answers 404 only while server
 * config switches the flag off, whatever the caller's own org has set. The
 * module of a gated controller imports FeatureFlagsModule.
 */
export const RequireServerFeature = (flag: SettableFeatureFlag) =>
  applyDecorators(
    SetMetadata(SERVER_FEATURE_KEY, flag),
    UseGuards(ServerFeatureGuard),
  );

@Injectable()
export class ServerFeatureGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly serverAllowsFeatureUseCase: ServerAllowsFeatureUseCase,
  ) {}

  canActivate(context: ExecutionContext): boolean {
    const flag = this.reflector.getAllAndOverride<
      SettableFeatureFlag | undefined
    >(SERVER_FEATURE_KEY, [context.getHandler(), context.getClass()]);
    if (flag && !this.serverAllowsFeatureUseCase.execute(flag)) {
      throw new NotFoundException();
    }
    return true;
  }
}
