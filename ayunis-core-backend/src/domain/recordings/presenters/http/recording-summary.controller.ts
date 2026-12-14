import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Logger,
  Param,
  ParseUUIDPipe,
  Post,
  Put,
  Query,
  Res,
  StreamableFile,
} from '@nestjs/common';
import type { Response } from 'express';
import { ApiOperation, ApiParam, ApiResponse, ApiTags } from '@nestjs/swagger';
import type { UUID } from 'crypto';
import { RequireFeature } from 'src/iam/feature-flags/application/guards/feature.guard';
import { FeatureFlag } from 'src/config/features.config';
import { EditRecordingSummaryCommand } from 'src/domain/recordings/application/use-cases/edit-recording-summary/edit-recording-summary.command';
import { EditRecordingSummaryUseCase } from 'src/domain/recordings/application/use-cases/edit-recording-summary/edit-recording-summary.use-case';
import { ExportRecordingSummaryQuery } from 'src/domain/recordings/application/use-cases/export-recording-summary/export-recording-summary.query';
import { ExportRecordingSummaryUseCase } from 'src/domain/recordings/application/use-cases/export-recording-summary/export-recording-summary.use-case';
import { FindRecordingQuery } from 'src/domain/recordings/application/use-cases/find-recording/find-recording.query';
import { FindRecordingUseCase } from 'src/domain/recordings/application/use-cases/find-recording/find-recording.use-case';
import { GetRecordingSummaryQuery } from 'src/domain/recordings/application/use-cases/get-recording-summary/get-recording-summary.query';
import { GetRecordingSummaryUseCase } from 'src/domain/recordings/application/use-cases/get-recording-summary/get-recording-summary.use-case';
import { RetryRecordingSummaryCommand } from 'src/domain/recordings/application/use-cases/retry-recording-summary/retry-recording-summary.command';
import { RetryRecordingSummaryUseCase } from 'src/domain/recordings/application/use-cases/retry-recording-summary/retry-recording-summary.use-case';
import { RequirePermission } from 'src/iam/authorization/application/decorators/permissions.decorator';
import { Permission } from 'src/iam/permissions/domain/value-objects/permission.enum';
import { EditRecordingSummaryDto } from 'src/domain/recordings/presenters/http/dtos/edit-recording-summary.dto';
import { ExportRecordingSummaryQueryDto } from 'src/domain/recordings/presenters/http/dtos/export-recording-summary.dto';
import { RecordingResponseDto } from 'src/domain/recordings/presenters/http/dtos/recording-response.dto';
import { RecordingSummaryResponseDto } from 'src/domain/recordings/presenters/http/dtos/recording-summary-response.dto';
import { RecordingDtoMapper } from './mappers/recording-dto.mapper';

const RECORDING_ID_PARAM = {
  name: 'id',
  description: 'The UUID of the recording',
  type: 'string',
  format: 'uuid',
} as const;

/** A recording's summary, generated in the background once it is transcribed. */
@ApiTags('recordings')
@RequireFeature(FeatureFlag.Recordings)
@Controller('recordings')
export class RecordingSummaryController {
  private readonly logger = new Logger(RecordingSummaryController.name);

  constructor(
    private readonly getSummary: GetRecordingSummaryUseCase,
    private readonly retrySummary: RetryRecordingSummaryUseCase,
    private readonly editSummary: EditRecordingSummaryUseCase,
    private readonly exportSummary: ExportRecordingSummaryUseCase,
    private readonly findRecording: FindRecordingUseCase,
    private readonly mapper: RecordingDtoMapper,
  ) {}

  @Get(':id/summary')
  @ApiOperation({ summary: "Get a recording's generated summary" })
  @ApiParam(RECORDING_ID_PARAM)
  @ApiResponse({ status: 200, type: RecordingSummaryResponseDto })
  @ApiResponse({
    status: 404,
    description: 'Recording not found, or its summary is not generated',
  })
  async summary(
    @Param('id', ParseUUIDPipe) id: UUID,
  ): Promise<RecordingSummaryResponseDto> {
    const { summary, speakers } = await this.getSummary.execute(
      new GetRecordingSummaryQuery(id),
    );
    return { content: summary.content ?? '', speakers };
  }

  @Get(':id/summary/export')
  @ApiOperation({
    summary: "Download a recording's generated summary as Word or PDF",
  })
  @ApiParam(RECORDING_ID_PARAM)
  @ApiResponse({
    status: 200,
    description: 'The summary document, titled with the recording name',
    content: {
      'application/octet-stream': {
        schema: { type: 'string', format: 'binary' },
      },
    },
  })
  @ApiResponse({
    status: 404,
    description: 'Recording not found, or its summary is not generated',
  })
  async export(
    @Param('id', ParseUUIDPipe) id: UUID,
    @Query() query: ExportRecordingSummaryQueryDto,
    @Res({ passthrough: true }) res: Response,
  ): Promise<StreamableFile> {
    this.logger.log({ recordingId: id, format: query.format }, 'export');
    const file = await this.exportSummary.execute(
      new ExportRecordingSummaryQuery(id, query.format),
    );
    const fileName = `${file.name}.${query.format}`;
    const asciiName = fileName.replace(/[^\x20-\x7e]|["\\]/g, '_');
    res.set({
      'Content-Type': file.mimeType,
      'Content-Disposition': `attachment; filename="${asciiName}"; filename*=UTF-8''${encodeURIComponent(fileName)}`,
    });
    return new StreamableFile(file.buffer);
  }

  @RequirePermission(Permission.MANAGE_RECORDINGS)
  @Put(':id/summary')
  @ApiOperation({
    summary: "Edit a recording's generated summary",
    description:
      'Replaces the summary text and its search index entries, so search, citations and chats about the recording use the edited text.',
  })
  @ApiParam(RECORDING_ID_PARAM)
  @ApiResponse({ status: 200, type: RecordingSummaryResponseDto })
  @ApiResponse({ status: 400, description: 'Empty or too long summary' })
  @ApiResponse({ status: 403, description: 'The recording is read-only' })
  @ApiResponse({ status: 404, description: 'Recording not found' })
  @ApiResponse({
    status: 409,
    description: 'The summary is not generated, or is being written',
  })
  async edit(
    @Param('id', ParseUUIDPipe) id: UUID,
    @Body() dto: EditRecordingSummaryDto,
  ): Promise<RecordingSummaryResponseDto> {
    this.logger.log({ recordingId: id }, 'edit');
    await this.editSummary.execute(
      new EditRecordingSummaryCommand(id, dto.content),
    );
    return this.summary(id);
  }

  @RequirePermission(Permission.MANAGE_RECORDINGS)
  @Post(':id/summary/retry')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Try a failed summary again',
    description:
      'Queues a new summary run, billed to the caller. While a run is queued or running, nothing more is queued.',
  })
  @ApiParam(RECORDING_ID_PARAM)
  @ApiResponse({ status: 200, type: RecordingResponseDto })
  @ApiResponse({ status: 403, description: 'The recording is read-only' })
  @ApiResponse({ status: 404, description: 'Recording not found' })
  @ApiResponse({
    status: 409,
    description: 'The summary is generated, or the transcript is not ready',
  })
  async retry(
    @Param('id', ParseUUIDPipe) id: UUID,
  ): Promise<RecordingResponseDto> {
    this.logger.log({ recordingId: id }, 'retry');
    await this.retrySummary.execute(new RetryRecordingSummaryCommand(id));
    return this.mapper.toDto(
      await this.findRecording.execute(new FindRecordingQuery(id)),
    );
  }
}
