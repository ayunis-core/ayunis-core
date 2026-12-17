import {
  Body,
  Controller,
  Delete,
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
import { AddRecordingSummaryCommand } from 'src/domain/recordings/application/use-cases/add-recording-summary/add-recording-summary.command';
import { AddRecordingSummaryUseCase } from 'src/domain/recordings/application/use-cases/add-recording-summary/add-recording-summary.use-case';
import { DeleteRecordingSummaryCommand } from 'src/domain/recordings/application/use-cases/delete-recording-summary/delete-recording-summary.command';
import { DeleteRecordingSummaryUseCase } from 'src/domain/recordings/application/use-cases/delete-recording-summary/delete-recording-summary.use-case';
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
import { AddRecordingSummaryDto } from 'src/domain/recordings/presenters/http/dtos/add-recording-summary.dto';
import { EditRecordingSummaryDto } from 'src/domain/recordings/presenters/http/dtos/edit-recording-summary.dto';
import { ExportRecordingSummaryQueryDto } from 'src/domain/recordings/presenters/http/dtos/export-recording-summary.dto';
import { RecordingResponseDto } from 'src/domain/recordings/presenters/http/dtos/recording-response.dto';
import {
  RecordingSummaryResponseDto,
  RecordingSummaryStateDto,
} from 'src/domain/recordings/presenters/http/dtos/recording-summary-response.dto';
import { RecordingDtoMapper } from './mappers/recording-dto.mapper';

const RECORDING_ID_PARAM = {
  name: 'id',
  description: 'The UUID of the recording',
  type: 'string',
  format: 'uuid',
} as const;

const SUMMARY_ID_PARAM = {
  name: 'summaryId',
  description: 'The UUID of one set of the recording minutes',
  type: 'string',
  format: 'uuid',
} as const;

/** A recording's minutes, generated in the background once it is transcribed. */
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
    private readonly addSummary: AddRecordingSummaryUseCase,
    private readonly deleteSummary: DeleteRecordingSummaryUseCase,
    private readonly findRecording: FindRecordingUseCase,
    private readonly mapper: RecordingDtoMapper,
  ) {}

  @RequirePermission(Permission.MANAGE_RECORDINGS)
  @Post(':id/summaries')
  @ApiOperation({
    summary: 'Add minutes from a template',
    description:
      'Queues minutes from a template the caller can read for a recording whose transcript is ready, billed to the caller. The template’s name and instructions are copied onto them, so later changes to the template do not affect them. They do not rename the recording or suggest speaker names, and do not count towards the recording upload limit.',
  })
  @ApiParam(RECORDING_ID_PARAM)
  @ApiResponse({ status: 201, type: RecordingSummaryStateDto })
  @ApiResponse({
    status: 400,
    description:
      'A workspace template chosen for a recording outside that workspace',
  })
  @ApiResponse({ status: 403, description: 'The recording is read-only' })
  @ApiResponse({ status: 404, description: 'Recording or template not found' })
  @ApiResponse({
    status: 409,
    description:
      'The transcript is not ready, or the recording has minutes from this template',
  })
  async add(
    @Param('id', ParseUUIDPipe) id: UUID,
    @Body() dto: AddRecordingSummaryDto,
  ): Promise<RecordingSummaryStateDto> {
    this.logger.log({ recordingId: id, templateId: dto.templateId }, 'add');
    return this.mapper.toSummaryState(
      await this.addSummary.execute(
        new AddRecordingSummaryCommand(id, dto.templateId),
      ),
    );
  }

  @Get(':id/summaries/:summaryId')
  @ApiOperation({ summary: "Get one set of a recording's generated minutes" })
  @ApiParam(RECORDING_ID_PARAM)
  @ApiParam(SUMMARY_ID_PARAM)
  @ApiResponse({ status: 200, type: RecordingSummaryResponseDto })
  @ApiResponse({
    status: 404,
    description: 'Recording or minutes not found, or not generated',
  })
  async summary(
    @Param('id', ParseUUIDPipe) id: UUID,
    @Param('summaryId', ParseUUIDPipe) summaryId: UUID,
  ): Promise<RecordingSummaryResponseDto> {
    const { summary, speakers } = await this.getSummary.execute(
      new GetRecordingSummaryQuery(id, summaryId),
    );
    return { content: summary.content ?? '', speakers };
  }

  @Get(':id/summaries/:summaryId/export')
  @ApiOperation({
    summary:
      "Download one set of a recording's generated minutes as Word or PDF",
  })
  @ApiParam(RECORDING_ID_PARAM)
  @ApiParam(SUMMARY_ID_PARAM)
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
    description: 'Recording or minutes not found, or not generated',
  })
  async export(
    @Param('id', ParseUUIDPipe) id: UUID,
    @Param('summaryId', ParseUUIDPipe) summaryId: UUID,
    @Query() query: ExportRecordingSummaryQueryDto,
    @Res({ passthrough: true }) res: Response,
  ): Promise<StreamableFile> {
    this.logger.log(
      { recordingId: id, summaryId, format: query.format },
      'export',
    );
    const file = await this.exportSummary.execute(
      new ExportRecordingSummaryQuery(id, summaryId, query.format),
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
  @Put(':id/summaries/:summaryId')
  @ApiOperation({
    summary: "Edit one set of a recording's generated minutes",
    description:
      'Replaces the text of these minutes and their search index entries, so search, citations and chats about the recording use the edited text.',
  })
  @ApiParam(RECORDING_ID_PARAM)
  @ApiParam(SUMMARY_ID_PARAM)
  @ApiResponse({ status: 200, type: RecordingSummaryResponseDto })
  @ApiResponse({ status: 400, description: 'Empty or too long summary' })
  @ApiResponse({ status: 403, description: 'The recording is read-only' })
  @ApiResponse({ status: 404, description: 'Recording or minutes not found' })
  @ApiResponse({
    status: 409,
    description: 'The minutes are not generated, or are being written',
  })
  async edit(
    @Param('id', ParseUUIDPipe) id: UUID,
    @Param('summaryId', ParseUUIDPipe) summaryId: UUID,
    @Body() dto: EditRecordingSummaryDto,
  ): Promise<RecordingSummaryResponseDto> {
    this.logger.log({ recordingId: id, summaryId }, 'edit');
    await this.editSummary.execute(
      new EditRecordingSummaryCommand(id, summaryId, dto.content),
    );
    return this.summary(id, summaryId);
  }

  @RequirePermission(Permission.MANAGE_RECORDINGS)
  @Post(':id/summaries/:summaryId/retry')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Try failed minutes again',
    description:
      'Queues a new run of these minutes, billed to the caller. While a run is queued or running, nothing more is queued.',
  })
  @ApiParam(RECORDING_ID_PARAM)
  @ApiParam(SUMMARY_ID_PARAM)
  @ApiResponse({ status: 200, type: RecordingResponseDto })
  @ApiResponse({ status: 403, description: 'The recording is read-only' })
  @ApiResponse({ status: 404, description: 'Recording or minutes not found' })
  @ApiResponse({
    status: 409,
    description: 'The minutes are generated',
  })
  async retry(
    @Param('id', ParseUUIDPipe) id: UUID,
    @Param('summaryId', ParseUUIDPipe) summaryId: UUID,
  ): Promise<RecordingResponseDto> {
    this.logger.log({ recordingId: id, summaryId }, 'retry');
    await this.retrySummary.execute(
      new RetryRecordingSummaryCommand(id, summaryId),
    );
    return this.mapper.toDto(
      await this.findRecording.execute(new FindRecordingQuery(id)),
    );
  }

  @RequirePermission(Permission.MANAGE_RECORDINGS)
  @Delete(':id/summaries/:summaryId')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({
    summary: "Delete one set of a recording's minutes",
    description:
      'Deletes these minutes in any state, with their search index entries. The recording and its transcript stay.',
  })
  @ApiParam(RECORDING_ID_PARAM)
  @ApiParam(SUMMARY_ID_PARAM)
  @ApiResponse({ status: 204, description: 'The minutes are deleted' })
  @ApiResponse({ status: 403, description: 'The recording is read-only' })
  @ApiResponse({ status: 404, description: 'Recording or minutes not found' })
  async delete(
    @Param('id', ParseUUIDPipe) id: UUID,
    @Param('summaryId', ParseUUIDPipe) summaryId: UUID,
  ): Promise<void> {
    this.logger.log({ recordingId: id, summaryId }, 'delete');
    await this.deleteSummary.execute(
      new DeleteRecordingSummaryCommand(id, summaryId),
    );
  }
}
