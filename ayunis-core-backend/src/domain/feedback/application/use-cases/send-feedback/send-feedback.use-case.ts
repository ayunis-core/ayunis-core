import { Injectable, Logger } from '@nestjs/common';
import { SendEmailCommand } from 'src/common/emails/application/use-cases/send-email/send-email.command';
import { SendEmailUseCase } from 'src/common/emails/application/use-cases/send-email/send-email.use-case';
import { getRequiredUserContext } from 'src/common/context/required-context';
import { ContextService } from 'src/common/context/services/context.service';
import { HandleUnexpectedErrors } from 'src/common/decorators/handle-unexpected-errors.decorator';
import {
  FeedbackDeliveryFailedError,
  UnexpectedFeedbackError,
} from 'src/domain/feedback/application/feedback.errors';
import { FeedbackArea } from 'src/domain/feedback/domain/feedback-area.enum';
import { SendFeedbackCommand } from './send-feedback.command';

const FEEDBACK_RECIPIENTS = ['help@ayunis.com', 'product@ayunis.com'];

@Injectable()
export class SendFeedbackUseCase {
  private readonly logger = new Logger(SendFeedbackUseCase.name);

  constructor(
    private readonly contextService: ContextService,
    private readonly sendEmailUseCase: SendEmailUseCase,
  ) {}

  @HandleUnexpectedErrors(UnexpectedFeedbackError)
  async execute(command: SendFeedbackCommand): Promise<void> {
    const { userId } = getRequiredUserContext(this.contextService);
    const areas = command.areas.length ? command.areas : [FeedbackArea.GENERAL];
    const receipt = await this.sendEmailUseCase.execute(
      new SendEmailCommand({
        to: FEEDBACK_RECIPIENTS.join(', '),
        subject: 'Ayunis Core Produktfeedback',
        text: `Bereiche: ${areas.join(', ')}\n\n${command.message.trim()}`,
      }),
    );

    if (
      !FEEDBACK_RECIPIENTS.every((recipient) =>
        receipt.acceptedRecipients.some(
          (accepted) => accepted.toLowerCase() === recipient,
        ),
      )
    ) {
      throw new FeedbackDeliveryFailedError();
    }
    this.logger.log({ userId, areaCount: areas.length }, 'Feedback sent');
  }
}
