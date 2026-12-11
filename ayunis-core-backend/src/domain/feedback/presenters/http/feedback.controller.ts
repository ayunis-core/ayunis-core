import { Body, Controller, HttpCode, HttpStatus, Post } from '@nestjs/common';
import { ApiNoContentResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { RateLimit } from 'src/common/decorators/rate-limit.decorator';
import { SendFeedbackCommand } from 'src/domain/feedback/application/use-cases/send-feedback/send-feedback.command';
import { SendFeedbackUseCase } from 'src/domain/feedback/application/use-cases/send-feedback/send-feedback.use-case';
import { SendFeedbackDto } from './dto/send-feedback.dto';

@ApiTags('feedback')
@Controller('feedback')
export class FeedbackController {
  constructor(private readonly sendFeedbackUseCase: SendFeedbackUseCase) {}

  @Post()
  @HttpCode(HttpStatus.NO_CONTENT)
  @RateLimit({ limit: 5, windowMs: 60 * 60 * 1000, keyBy: 'user' })
  @ApiOperation({ summary: 'Send feedback from the current user' })
  @ApiNoContentResponse()
  async send(@Body() dto: SendFeedbackDto): Promise<void> {
    await this.sendFeedbackUseCase.execute(
      new SendFeedbackCommand(dto.message, dto.areas ?? []),
    );
  }
}
