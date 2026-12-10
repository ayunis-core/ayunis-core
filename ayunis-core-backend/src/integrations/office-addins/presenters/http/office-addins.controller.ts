import { Controller, Get, Param, Res } from '@nestjs/common';
import { ApiExcludeEndpoint } from '@nestjs/swagger';
import type { Response } from 'express';
import { Public } from 'src/common/guards/public.guard';
import { GetOfficeAddinManifestCommand } from 'src/integrations/office-addins/application/use-cases/get-office-addin-manifest/get-office-addin-manifest.command';
import { GetOfficeAddinManifestUseCase } from 'src/integrations/office-addins/application/use-cases/get-office-addin-manifest/get-office-addin-manifest.use-case';

// Downloaded by tenant admins to deploy the add-in, not by the frontend, so
// it stays out of the OpenAPI spec and the generated client.
@Controller('office-addins')
export class OfficeAddinsController {
  constructor(
    private readonly getOfficeAddinManifestUseCase: GetOfficeAddinManifestUseCase,
  ) {}

  // Headers are set after rendering: @Header would also label the JSON
  // 404 of an unknown or disabled surface as XML.
  @Public()
  @ApiExcludeEndpoint()
  @Get(':surface/manifest.xml')
  async getManifest(
    @Param('surface') surface: string,
    @Res({ passthrough: true }) response: Response,
  ): Promise<string> {
    const manifest = await this.getOfficeAddinManifestUseCase.execute(
      new GetOfficeAddinManifestCommand({ surface }),
    );
    response.set({
      'Content-Type': 'application/xml; charset=utf-8',
      'Cache-Control': 'no-cache',
    });
    return manifest;
  }
}
