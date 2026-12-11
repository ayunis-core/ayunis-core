import type { FeedbackArea } from 'src/domain/feedback/domain/feedback-area.enum';

export class SendFeedbackCommand {
  constructor(
    public readonly message: string,
    public readonly areas: FeedbackArea[] = [],
  ) {}
}
