import { Module } from '@nestjs/common';
import { ContextModule } from 'src/common/context/context.module';
import { SpeechPort } from './application/ports/speech.port';
import { SpeechLanguageDetectorService } from './application/services/speech-language-detector.service';
import { SynthesizeSpeechUseCase } from './application/use-cases/synthesize-speech/synthesize-speech.use-case';
import { MistralSpeechService } from 'src/domain/speech/infrastructure/adapters/mistral/mistral-speech.service';
import { SpeechController } from './presenters/http/speech.controller';
import { FeatureFlagsModule } from 'src/iam/feature-flags/feature-flags.module';

@Module({
  imports: [ContextModule, FeatureFlagsModule],
  controllers: [SpeechController],
  providers: [
    SynthesizeSpeechUseCase,
    SpeechLanguageDetectorService,
    { provide: SpeechPort, useClass: MistralSpeechService },
  ],
})
export class SpeechModule {}
