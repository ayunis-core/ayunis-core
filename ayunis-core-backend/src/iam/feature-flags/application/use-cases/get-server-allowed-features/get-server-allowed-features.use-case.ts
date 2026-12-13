import { Injectable } from '@nestjs/common';
import { ServerAllowsFeatureUseCase } from 'src/iam/feature-flags/application/use-cases/server-allows-feature/server-allows-feature.use-case';
import {
  SETTABLE_FEATURE_FLAGS,
  type SettableFeatureFlag,
} from 'src/iam/feature-flags/domain/settable-feature-flag';

/** `ServerAllowsFeatureUseCase` for every settable flag at once. */
@Injectable()
export class GetServerAllowedFeaturesUseCase {
  constructor(
    private readonly serverAllowsFeatureUseCase: ServerAllowsFeatureUseCase,
  ) {}

  execute(): Record<SettableFeatureFlag, boolean> {
    return Object.fromEntries(
      SETTABLE_FEATURE_FLAGS.map((flag) => [
        flag,
        this.serverAllowsFeatureUseCase.execute(flag),
      ]),
    ) as Record<SettableFeatureFlag, boolean>;
  }
}
