import { render } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import CreateDocumentWidget from './CreateDocumentWidget';

const { lookup } = vi.hoisted(() => ({ lookup: vi.fn() }));
vi.mock('./useCreatedArtifactId', () => ({ useCreatedArtifactId: lookup }));

const id = 'a0eb2b25-caa7-4e26-a39f-33b175fc2d61';
const success = 'Tool has been displayed successfully';
const content = {
  type: 'tool_use' as const,
  name: 'create_document',
  id: 'tool-1',
  params: { title: 'Report' },
};

it('opens only the newly created document once, even with an older title match', () => {
  const open = vi.fn();
  lookup.mockReturnValue('older-document-with-same-title');
  const props = { content, threadId: 'thread', onOpenArtifact: open };
  const { rerender } = render(<CreateDocumentWidget {...props} isStreaming />);
  expect(open).not.toHaveBeenCalled();
  rerender(<CreateDocumentWidget {...props} result={success} />);
  expect(open).not.toHaveBeenCalled();
  lookup.mockReturnValue(id);
  rerender(<CreateDocumentWidget {...props} result={success} />);
  expect(open).toHaveBeenCalledWith(id);
  rerender(
    <CreateDocumentWidget
      {...props}
      result={success}
      onOpenArtifact={(value) => open(value)}
    />,
  );
  expect(open).toHaveBeenCalledTimes(1);
});

it('does not open a saved document when revisiting a conversation', () => {
  const open = vi.fn();
  lookup.mockReturnValue(id);
  render(
    <CreateDocumentWidget
      content={content}
      threadId="thread"
      result={success}
      onOpenArtifact={open}
    />,
  );
  expect(open).not.toHaveBeenCalled();
});
