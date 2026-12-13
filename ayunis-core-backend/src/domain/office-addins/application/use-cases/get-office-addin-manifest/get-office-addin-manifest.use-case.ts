import { Inject, Injectable } from '@nestjs/common';
import { ConfigType } from '@nestjs/config';
import { HandleUnexpectedErrors } from 'src/common/decorators/handle-unexpected-errors.decorator';
import { appConfig } from 'src/config/app.config';
import {
  isSurfaceEnabled,
  SURFACE_REGISTRY,
} from 'src/config/surface-registry';
import {
  OfficeAddinManifestNotFoundError,
  UnexpectedOfficeAddinError,
} from 'src/domain/office-addins/application/office-addins.errors';
import {
  isManifestSurface,
  OFFICE_ADDIN_MANIFESTS,
} from 'src/domain/office-addins/application/util/office-addin-manifests.util';
import { GetServerAllowedFeaturesUseCase } from 'src/iam/feature-flags/application/use-cases/get-server-allowed-features/get-server-allowed-features.use-case';
import type { GetOfficeAddinManifestCommand } from './get-office-addin-manifest.command';

/**
 * The manifest is downloaded without sign-in, so it follows server config;
 * an org with the add-in off is refused when signing in to it.
 */
@Injectable()
export class GetOfficeAddinManifestUseCase {
  constructor(
    @Inject(appConfig.KEY)
    private readonly app: ConfigType<typeof appConfig>,
    private readonly getServerAllowedFeaturesUseCase: GetServerAllowedFeaturesUseCase,
  ) {}

  @HandleUnexpectedErrors(UnexpectedOfficeAddinError)
  execute(command: GetOfficeAddinManifestCommand): Promise<string> {
    const { surface } = command;
    if (
      !isManifestSurface(surface) ||
      !isSurfaceEnabled(
        SURFACE_REGISTRY[surface],
        this.getServerAllowedFeaturesUseCase.execute(),
      )
    ) {
      throw new OfficeAddinManifestNotFoundError();
    }
    return Promise.resolve(
      OFFICE_ADDIN_MANIFESTS[surface](this.app.frontend.baseUrl),
    );
  }
}
