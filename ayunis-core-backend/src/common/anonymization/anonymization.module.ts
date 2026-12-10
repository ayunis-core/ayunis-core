import { ConfigModule, type ConfigType } from '@nestjs/config';
import { anonymizationMeasurementConfig } from 'src/config/anonymization-measurement.config';
import { anonymizationConfig } from 'src/config/anonymization.config';
import { AnonymizationMeasurementService } from './infrastructure/providers/anonymization-measurement.service';
import { Module } from '@nestjs/common';
import { AnonymizationPort } from './application/ports/anonymization.port';
import { PresidioAnonymizationProvider } from './infrastructure/providers/presidio-anonymization.provider';
import { AyunisAnonymizationProvider } from './infrastructure/providers/ayunis-anonymization.provider';
import { AnonymizeTextUseCase } from './application/use-cases/anonymize-text/anonymize-text.use-case';

@Module({
  imports: [
    ConfigModule.forFeature(anonymizationMeasurementConfig),
    ConfigModule.forFeature(anonymizationConfig),
  ],
  providers: [
    AnonymizationMeasurementService,
    PresidioAnonymizationProvider,
    AyunisAnonymizationProvider,
    {
      // Selected by ANONYMIZATION_PROVIDER (default presidio).
      provide: AnonymizationPort,
      inject: [
        anonymizationConfig.KEY,
        PresidioAnonymizationProvider,
        AyunisAnonymizationProvider,
      ],
      useFactory: (
        config: ConfigType<typeof anonymizationConfig>,
        presidio: PresidioAnonymizationProvider,
        ayunis: AyunisAnonymizationProvider,
      ): AnonymizationPort =>
        config.provider === 'ayunis' ? ayunis : presidio,
    },
    AnonymizeTextUseCase,
  ],
  exports: [AnonymizationPort, AnonymizeTextUseCase],
})
export class AnonymizationModule {}
