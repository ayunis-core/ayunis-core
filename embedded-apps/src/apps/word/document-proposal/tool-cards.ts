import { createToolCardRegistry } from '@/conversation/tool-cards';
import { WordProposalCard } from '@/apps/word/document-proposal/WordProposalCard';

export const wordProposalToolCards = createToolCardRegistry({
  create_document: { render: WordProposalCard },
  update_document: { render: WordProposalCard },
});
