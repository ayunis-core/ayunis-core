import { ConfigModule } from '@nestjs/config';
import transcriptionConfig from 'src/config/transcription.config';
import { AudioSegmenterPort } from './application/ports/audio-segmenter.port';
import { FfmpegAudioSegmenterAdapter } from 'src/domain/transcriptions/infrastructure/adapters/ffmpeg/ffmpeg-audio-segmenter.adapter';
import { TranscribeRecordingUseCase } from './application/use-cases/transcribe-recording/transcribe-recording.use-case';
import { Module } from '@nestjs/common';
import { TranscriptionsController } from './presenters/http/transcriptions.controller';
import { TranscribeUseCase } from './application/use-cases/transcribe/transcribe.use-case';
import { TranscriptionPort } from './application/ports/transcription.port';
import { MistralTranscriptionService } from 'src/domain/transcriptions/infrastructure/adapters/mistral/mistral-transcription.service';
import { ContextModule } from 'src/common/context/context.module';
import { PlatformConfigModule } from 'src/iam/platform-config/platform-config.module';
import { QuotasModule } from 'src/iam/quotas/quotas.module';
import { BilledTranscriptionCaller } from './application/services/billed-transcription-caller.service';

@Module({
  imports: [
    ContextModule,
    ConfigModule.forFeature(transcriptionConfig),
    PlatformConfigModule,
    QuotasModule,
  ],
  controllers: [TranscriptionsController],
  providers: [
    TranscribeUseCase,
    TranscribeRecordingUseCase,
    BilledTranscriptionCaller,
    { provide: AudioSegmenterPort, useClass: FfmpegAudioSegmenterAdapter },
    {
      provide: TranscriptionPort,
      useClass: MistralTranscriptionService,
    },
  ],
  exports: [TranscriptionPort, TranscribeUseCase, TranscribeRecordingUseCase],
})
export class TranscriptionsModule {}
