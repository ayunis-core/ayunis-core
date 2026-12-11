// @vitest-environment jsdom
import type { ArtifactResponseDto } from '@/shared/api/schemas';
import { describe, expect, it, vi } from 'vitest';
import { applyWordProposal } from '@/features/word-document/tools/document-apply/apply-proposal';

const reference = {
  artifactId: '75aa6dcc-2db0-4e8d-a5a2-fdf06060e13a',
  version: 1,
};
const threadId = 'thread-1';
const artifact = {
  id: reference.artifactId,
  threadId,
  type: 'document',
  currentVersionNumber: 1,
  versions: [
    {
      artifactId: reference.artifactId,
      versionNumber: 1,
      content: '<h1>Proposal</h1><img src="https://example.test/remote">',
    },
  ],
} as ArtifactResponseDto;

function request(remote: ArtifactResponseDto | undefined = artifact) {
  return {
    reference,
    threadId,
    revalidate: vi.fn().mockResolvedValue(remote),
    insert: vi.fn().mockResolvedValue('applied'),
    signal: new AbortController().signal,
  };
}

describe('applyWordProposal', () => {
  it('inserts the revalidated artifact content without fetching embedded images', async () => {
    const input = request();
    expect(await applyWordProposal(input)).toBe('applied');
    expect(input.revalidate).toHaveBeenCalledOnce();
    expect(input.insert).toHaveBeenCalledExactlyOnceWith(
      '<h1>Proposal</h1>',
      input.signal,
    );
  });

  it.each([
    { ...artifact, currentVersionNumber: 2 },
    { ...artifact, threadId: 'other' },
    { ...artifact, id: 'other' },
    { ...artifact, type: 'diagram' as const },
  ])(
    'refuses changed or mismatched content before invoking Word',
    async (remote) => {
      const input = request(remote);
      expect(await applyWordProposal(input)).not.toBe('applied');
      expect(input.insert).not.toHaveBeenCalled();
    },
  );

  it('never applies after the confirmation is canceled during revalidation', async () => {
    const controller = new AbortController();
    const input = {
      ...request(),
      signal: controller.signal,
      revalidate: () => {
        controller.abort();
        return Promise.resolve(artifact);
      },
    };
    await expect(applyWordProposal(input)).rejects.toMatchObject({
      name: 'AbortError',
    });
    expect(input.insert).not.toHaveBeenCalled();
  });
});
