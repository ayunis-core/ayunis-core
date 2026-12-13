import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Patch,
  ParseIntPipe,
  ParseUUIDPipe,
  Res,
  StreamableFile,
  Logger,
} from '@nestjs/common';
import {
  ApiBody,
  ApiOperation,
  ApiParam,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import type { UUID } from 'crypto';
import { Response } from 'express';
import { Readable } from 'stream';
import {
  CurrentUser,
  UserProperty,
} from 'src/iam/authentication/application/decorators/current-user.decorator';
import { DownloadMessageImageUseCase } from 'src/domain/threads/application/use-cases/download-message-image/download-message-image.use-case';
import { DownloadMessageImageQuery } from 'src/domain/threads/application/use-cases/download-message-image/download-message-image.query';
import { SurfaceScope } from 'src/config/surface-scope';
import { RequireSurfaceScope } from 'src/iam/authorization/application/decorators/surface-scope.decorator';
import { RequireAcademyCertificate } from 'src/iam/academy-access/application/decorators/academy-certificate.decorator';
import { FindThreadUseCase } from 'src/domain/threads/application/use-cases/find-thread/find-thread.use-case';
import { FindThreadQuery } from 'src/domain/threads/application/use-cases/find-thread/find-thread.query';
import { EditUserMessageUseCase } from 'src/domain/messages/application/use-cases/edit-user-message/edit-user-message.use-case';
import { EditUserMessageCommand } from 'src/domain/messages/application/use-cases/edit-user-message/edit-user-message.command';
import { EditUserMessageDto } from 'src/domain/threads/presenters/http/dtos/edit-user-message.dto';
import { InvalidateHistoryFromMessageUseCase } from 'src/domain/threads/application/use-cases/invalidate-history-from-message/invalidate-history-from-message.use-case';
import { InvalidateHistoryFromMessageCommand } from 'src/domain/threads/application/use-cases/invalidate-history-from-message/invalidate-history-from-message.command';

@ApiTags('threads')
@RequireAcademyCertificate()
@Controller('threads')
export class ThreadMessagesController {
  private readonly logger = new Logger(ThreadMessagesController.name);

  constructor(
    private readonly downloadMessageImageUseCase: DownloadMessageImageUseCase,
    private readonly findThreadUseCase: FindThreadUseCase,
    private readonly editUserMessageUseCase: EditUserMessageUseCase,
    private readonly invalidateHistoryFromMessageUseCase: InvalidateHistoryFromMessageUseCase,
  ) {}

  @RequireSurfaceScope(SurfaceScope.CHAT)
  @Patch(':threadId/messages/:messageId')
  @ApiOperation({
    summary:
      'Edit the text of a prompt the user sent; the rest of the chat stays as it is',
  })
  @ApiParam({ name: 'threadId', type: 'string', format: 'uuid' })
  @ApiParam({ name: 'messageId', type: 'string', format: 'uuid' })
  @ApiBody({ type: EditUserMessageDto })
  @ApiResponse({ status: 204, description: 'The prompt was edited' })
  @ApiResponse({
    status: 400,
    description: 'Empty text, or the message is not a prompt the user wrote',
  })
  @ApiResponse({ status: 404, description: 'Thread or message not found' })
  @HttpCode(HttpStatus.NO_CONTENT)
  async edit(
    @Param('threadId', ParseUUIDPipe) threadId: UUID,
    @Param('messageId', ParseUUIDPipe) messageId: UUID,
    @Body() dto: EditUserMessageDto,
  ): Promise<void> {
    this.logger.log({ threadId, messageId }, 'edit');
    // Only the owner may edit: the thread is looked up for the current user.
    const { thread } = await this.findThreadUseCase.execute(
      new FindThreadQuery(threadId),
    );
    // Before the edit: should the edit fail afterwards, a summary was dropped
    // for nothing, while the other order could leave an outdated one in use.
    await this.invalidateHistoryFromMessageUseCase.execute(
      new InvalidateHistoryFromMessageCommand(thread.id, messageId),
    );
    await this.editUserMessageUseCase.execute(
      new EditUserMessageCommand(
        {
          id: thread.id,
          isAnonymous: thread.isAnonymous,
          modelId: thread.model?.model.id,
        },
        messageId,
        dto.text,
      ),
    );
  }

  @RequireSurfaceScope(SurfaceScope.CHAT)
  @Get(':threadId/messages/:messageId/images/:index')
  @ApiOperation({ summary: 'Download an image attached to a message' })
  @ApiParam({ name: 'threadId', type: 'string', format: 'uuid' })
  @ApiParam({ name: 'messageId', type: 'string', format: 'uuid' })
  @ApiParam({ name: 'index', type: 'number' })
  @ApiResponse({ status: 200, description: 'Image streamed successfully' })
  @ApiResponse({
    status: 404,
    description: 'Thread, message, or image not found',
  })
  async download(
    @CurrentUser(UserProperty.ID) userId: UUID,
    @Param('threadId', ParseUUIDPipe) threadId: UUID,
    @Param('messageId', ParseUUIDPipe) messageId: UUID,
    @Param('index', ParseIntPipe) index: number,
    @Res({ passthrough: true }) res: Response,
  ): Promise<StreamableFile> {
    this.logger.log({ threadId, messageId, index }, 'download');

    const download = await this.downloadMessageImageUseCase.execute(
      new DownloadMessageImageQuery(threadId, messageId, index, userId),
    );

    res.set('X-Content-Type-Options', 'nosniff');
    return new StreamableFile(download.stream as unknown as Readable, {
      type: download.contentType,
      disposition: `inline; filename="${download.filename}"`,
    });
  }
}
