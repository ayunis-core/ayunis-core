import { createToolCardRegistry } from '@ayunis/chat/tool-cards';
import { WordProposalCard } from './WordProposalCard';

export const wordProposalToolCards = createToolCardRegistry({
  create_document: { render: WordProposalCard },
  update_document: { render: WordProposalCard },
});
