import { ApplicationError } from 'src/common/errors/base.error';

export class FeedbackDeliveryFailedError extends ApplicationError {
  constructor() {
    super(
      'Feedback was not accepted for delivery',
      'FEEDBACK_DELIVERY_FAILED',
      502,
    );
  }
}

export class UnexpectedFeedbackError extends ApplicationError {
  constructor(error: Error) {
    super('Unexpected feedback error', 'UNEXPECTED_FEEDBACK_ERROR', 500);
    this.cause = error;
  }
}
