import { Module } from '@nestjs/common';
import { FeatureFlagsModule } from 'src/iam/feature-flags/feature-flags.module';
import { GetOfficeAddinManifestUseCase } from './application/use-cases/get-office-addin-manifest/get-office-addin-manifest.use-case';
import { OfficeAddinsController } from './presenters/http/office-addins.controller';

@Module({
  imports: [FeatureFlagsModule],
  controllers: [OfficeAddinsController],
  providers: [GetOfficeAddinManifestUseCase],
})
export class OfficeAddinsModule {}
