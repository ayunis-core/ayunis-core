import type { ArtifactResponseDto } from '@/shared/api/schemas';
import {
  findProposalVersion,
  type ProposalReference,
} from '@/features/word-document/tools/document-proposal/proposal';

import type { WordInsertOutcome } from '@/features/word-document/host/word-insert';

export type WordApplyOutcome =
  WordInsertOutcome | 'proposalUnavailable' | 'proposalChanged' | 'failed';

interface ApplyProposalRequest {
  readonly reference: ProposalReference;
  readonly threadId: string;
  readonly revalidate: () => Promise<ArtifactResponseDto | undefined>;
  readonly insert: (
    html: string,
    signal: AbortSignal,
  ) => Promise<WordInsertOutcome>;
  readonly signal: AbortSignal;
}

export async function applyWordProposal({
  reference,
  threadId,
  revalidate,
  insert,
  signal,
}: ApplyProposalRequest): Promise<WordApplyOutcome> {
  signal.throwIfAborted();
  const artifact = await revalidate();
  signal.throwIfAborted();

  const version = findProposalVersion(reference, threadId, artifact);
  if (!artifact || !version) return 'proposalUnavailable';
  if (artifact.currentVersionNumber !== reference.version)
    return 'proposalChanged';

  const content = document.createElement('template');
  content.innerHTML = version.content;
  // A proposal can contain a tracking image URL even after Core sanitizes it.
  content.content.querySelectorAll('img').forEach((image) => image.remove());
  return insert(content.innerHTML, signal);
}
