import { createToolCardRegistry } from '@/shared/lib/tool-cards';
import { WordProposalCard } from '@/features/word-document/tools/document-proposal/WordProposalCard';

export const wordProposalToolCards = createToolCardRegistry({
  create_document: { render: WordProposalCard },
  update_document: { render: WordProposalCard },
});
