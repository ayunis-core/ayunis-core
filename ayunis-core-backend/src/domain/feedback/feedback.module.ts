import { Module } from '@nestjs/common';
import { EmailsModule } from 'src/common/emails/emails.module';
import { SendFeedbackUseCase } from 'src/domain/feedback/application/use-cases/send-feedback/send-feedback.use-case';
import { FeedbackController } from 'src/domain/feedback/presenters/http/feedback.controller';

@Module({
  imports: [EmailsModule],
  controllers: [FeedbackController],
  providers: [SendFeedbackUseCase],
})
export class FeedbackModule {}
