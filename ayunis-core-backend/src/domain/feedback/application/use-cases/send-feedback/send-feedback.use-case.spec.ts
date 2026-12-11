import type { SendEmailUseCase } from 'src/common/emails/application/use-cases/send-email/send-email.use-case';
import { createMockContextService } from 'src/common/context/testing/context.fixtures';
import { FeedbackDeliveryFailedError } from 'src/domain/feedback/application/feedback.errors';
import { FeedbackArea } from 'src/domain/feedback/domain/feedback-area.enum';
import { SendFeedbackCommand } from './send-feedback.command';
import { SendFeedbackUseCase } from './send-feedback.use-case';

describe('SendFeedbackUseCase', () => {
  const recipients = ['help@ayunis.com', 'product@ayunis.com'];

  function setup(acceptedRecipients = recipients) {
    const sendEmailUseCase = {
      execute: jest.fn().mockResolvedValue({
        messageId: 'message-1',
        acceptedRecipients,
        rejectedRecipients: [],
        pendingRecipients: [],
        statusCode: 250,
      }),
    } as unknown as SendEmailUseCase;
    const useCase = new SendFeedbackUseCase(
      createMockContextService(),
      sendEmailUseCase,
    );
    return { useCase, sendEmailUseCase };
  }

  it('sends general feedback when no area is selected', async () => {
    const { useCase, sendEmailUseCase } = setup();
    await useCase.execute(new SendFeedbackCommand('  Hello  '));
    expect(sendEmailUseCase.execute).toHaveBeenCalledWith(
      expect.objectContaining({
        to: recipients.join(', '),
        text: 'Bereiche: general\n\nHello',
      }),
    );
  });

  it.each([
    { acceptedRecipients: [] },
    { acceptedRecipients: ['help@ayunis.com'] },
    { acceptedRecipients: ['product@ayunis.com'] },
  ])(
    'does not report success unless both recipients accept the message',
    async ({ acceptedRecipients }) => {
      const { useCase } = setup(acceptedRecipients);
      await expect(
        useCase.execute(new SendFeedbackCommand('Hello', [FeedbackArea.CHAT])),
      ).rejects.toBeInstanceOf(FeedbackDeliveryFailedError);
    },
  );
});
