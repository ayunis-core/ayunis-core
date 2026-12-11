import type { FeedbackArea } from '@ayunis/api-client/schemas';

export interface FeedbackFormFields {
  message: string;
  areas: FeedbackArea[];
}
