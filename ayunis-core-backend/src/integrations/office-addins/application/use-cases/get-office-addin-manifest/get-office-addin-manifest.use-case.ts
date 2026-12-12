import { Inject, Injectable } from '@nestjs/common';
import { ConfigType } from '@nestjs/config';
import { HandleUnexpectedErrors } from 'src/common/decorators/handle-unexpected-errors.decorator';
import { appConfig } from 'src/config/app.config';
import { featuresConfig } from 'src/config/features.config';
import {
  isSurfaceEnabled,
  SURFACE_REGISTRY,
} from 'src/config/surface-registry';
import {
  OfficeAddinManifestNotFoundError,
  UnexpectedOfficeAddinError,
} from 'src/integrations/office-addins/application/office-addins.errors';
import {
  isManifestSurface,
  OFFICE_ADDIN_MANIFESTS,
} from 'src/integrations/office-addins/application/util/office-addin-manifests';
import type { GetOfficeAddinManifestCommand } from './get-office-addin-manifest.command';

@Injectable()
export class GetOfficeAddinManifestUseCase {
  constructor(
    @Inject(appConfig.KEY)
    private readonly app: ConfigType<typeof appConfig>,
    @Inject(featuresConfig.KEY)
    private readonly features: ConfigType<typeof featuresConfig>,
  ) {}

  @HandleUnexpectedErrors(UnexpectedOfficeAddinError)
  execute(command: GetOfficeAddinManifestCommand): Promise<string> {
    const { surface } = command;
    if (
      !isManifestSurface(surface) ||
      !isSurfaceEnabled(SURFACE_REGISTRY[surface], this.features)
    ) {
      throw new OfficeAddinManifestNotFoundError();
    }
    return Promise.resolve(
      OFFICE_ADDIN_MANIFESTS[surface](this.app.frontend.baseUrl),
    );
  }
}
