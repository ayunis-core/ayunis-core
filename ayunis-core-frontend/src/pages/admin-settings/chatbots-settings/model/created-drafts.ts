import type { Chatbot } from './chatbots';

const drafts: Chatbot[] = [];

export const isComplete = (draft: Chatbot) => Boolean(draft.name && draft.task);

export function rememberDraft(draft: Chatbot) {
  drafts.unshift(draft);
}

export const createdDrafts = (): readonly Chatbot[] => drafts;
