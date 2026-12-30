import {
  Controller,
  Post,
  UseInterceptors,
  UploadedFile,
  Body,
  BadRequestException,
  Logger,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ApiTags, ApiBearerAuth } from '@nestjs/swagger';
import { TranscribeUseCase } from 'src/domain/transcriptions/application/use-cases/transcribe/transcribe.use-case';
import { TranscribeCommand } from 'src/domain/transcriptions/application/use-cases/transcribe/transcribe.command';
import { MAX_AUDIO_FILE_SIZE_BYTES } from 'src/domain/transcriptions/domain/audio-limits';
import { TranscriptionResponseDto } from './dtos/transcription-response.dto';
import { ApiTranscribe } from './decorators/api-transcribe.decorator';
import { RequireAcademyCertificate } from 'src/iam/academy-access/application/decorators/academy-certificate.decorator';
import { SurfaceScope } from 'src/config/surface-scope';
import { RequireSurfaceScope } from 'src/iam/authorization/application/decorators/surface-scope.decorator';

@ApiTags('transcriptions')
@ApiBearerAuth()
@RequireAcademyCertificate()
@Controller('transcriptions')
export class TranscriptionsController {
  private readonly logger = new Logger(TranscriptionsController.name);

  constructor(private readonly transcribeUseCase: TranscribeUseCase) {}

  @RequireSurfaceScope(SurfaceScope.VOICE)
  @Post()
  @UseInterceptors(
    FileInterceptor('file', {
      limits: { fileSize: MAX_AUDIO_FILE_SIZE_BYTES },
    }),
  )
  @ApiTranscribe()
  async transcribe(
    // Multer leaves this undefined when the request carries no file, so the
    // guard clause has to come before the first dereference.
    @UploadedFile() file: Express.Multer.File | undefined,
    @Body('language') language?: string,
  ): Promise<TranscriptionResponseDto> {
    if (!file) {
      throw new BadRequestException('No audio file provided');
    }

    this.logger.log(
      {
        fileName: file.originalname,
        mimeType: file.mimetype,
        fileSize: file.size,
        language,
      },
      'Transcription request received',
    );

    const command = new TranscribeCommand({
      file: file.buffer,
      fileName: file.originalname,
      mimeType: file.mimetype,
      language,
    });

    const transcriptedText = await this.transcribeUseCase.execute(command);

    return new TranscriptionResponseDto(transcriptedText);
  }
}
