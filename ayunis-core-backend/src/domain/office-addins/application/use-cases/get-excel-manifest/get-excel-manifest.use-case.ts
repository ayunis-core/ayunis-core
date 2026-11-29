import { Inject, Injectable } from '@nestjs/common';
import { ConfigType } from '@nestjs/config';
import { HandleUnexpectedErrors } from 'src/common/decorators/handle-unexpected-errors.decorator';
import { appConfig } from 'src/config/app.config';
import { UnexpectedOfficeAddinError } from 'src/domain/office-addins/application/office-addins.errors';
import { renderExcelManifest } from 'src/domain/office-addins/application/util/render-excel-manifest';

@Injectable()
export class GetExcelManifestUseCase {
  constructor(
    @Inject(appConfig.KEY)
    private readonly app: ConfigType<typeof appConfig>,
  ) {}

  @HandleUnexpectedErrors(UnexpectedOfficeAddinError)
  execute(): Promise<string> {
    return Promise.resolve(renderExcelManifest(this.app.frontend.baseUrl));
  }
}
