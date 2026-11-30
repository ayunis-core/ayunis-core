import {
  Body,
  Controller,
  HttpCode,
  HttpStatus,
  Logger,
  Param,
  ParseUUIDPipe,
  Patch,
} from '@nestjs/common';
import {
  ApiBody,
  ApiOperation,
  ApiParam,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import type { UUID } from 'crypto';
import { SurfaceScope } from 'src/config/surface-scope';
import { RequireSurfaceScope } from 'src/iam/authorization/application/decorators/surface-scope.decorator';
import { RequireAcademyCertificate } from 'src/iam/academy-access/application/decorators/academy-certificate.decorator';
import { EditUserMessageUseCase } from 'src/domain/runs/application/use-cases/edit-user-message/edit-user-message.use-case';
import { EditUserMessageCommand } from 'src/domain/runs/application/use-cases/edit-user-message/edit-user-message.command';
import { EditUserMessageDto } from './dto/edit-user-message.dto';

@ApiTags('threads')
@RequireAcademyCertificate()
@Controller('threads')
export class ThreadMessagesController {
  private readonly logger = new Logger(ThreadMessagesController.name);

  constructor(
    private readonly editUserMessageUseCase: EditUserMessageUseCase,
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
  async editMessage(
    @Param('threadId', ParseUUIDPipe) threadId: UUID,
    @Param('messageId', ParseUUIDPipe) messageId: UUID,
    @Body() dto: EditUserMessageDto,
  ): Promise<void> {
    this.logger.log({ threadId, messageId }, 'editMessage');
    await this.editUserMessageUseCase.execute(
      new EditUserMessageCommand(threadId, messageId, dto.text),
    );
  }
}
