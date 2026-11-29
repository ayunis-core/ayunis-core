import { Module } from '@nestjs/common';
import { GetExcelManifestUseCase } from './application/use-cases/get-excel-manifest/get-excel-manifest.use-case';
import { GetOutlookManifestUseCase } from './application/use-cases/get-outlook-manifest/get-outlook-manifest.use-case';
import { OfficeAddinsController } from './presenters/http/office-addins.controller';

@Module({
  controllers: [OfficeAddinsController],
  providers: [GetExcelManifestUseCase, GetOutlookManifestUseCase],
})
export class OfficeAddinsModule {}
