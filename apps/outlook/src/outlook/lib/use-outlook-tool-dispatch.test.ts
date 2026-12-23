import { renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { rememberChatItem } from '@/features/outlook-tools';
import { useOutlookToolDispatch } from '@/outlook/lib/use-outlook-tool-dispatch';

const SOURCE = '<original@e2e.local>';

/** What the reading pane records when it starts one of the chat's runs. */
function readingPaneStartsRun(threadId: string) {
  window.localStorage.setItem(
    'ayunis.outlook.chatItems',
    JSON.stringify({ [threadId]: `read:internet:${SOURCE}` }),
  );
}

function openInReplyPane(threadId: string) {
  const { result } = renderHook(() =>
    useOutlookToolDispatch(threadId, vi.fn()),
  );
  const { dispatch } = result.current;
  dispatch.resumeOnOpen?.();
  return dispatch;
}

beforeEach(() => {
  window.localStorage.clear();
  vi.stubGlobal('Office', {
    context: {
      mailbox: {
        item: { itemId: '', inReplyTo: SOURCE, subject: {}, body: {} },
      },
    },
  });
});
afterEach(() => vi.unstubAllGlobals());

describe(useOutlookToolDispatch.name, () => {
  it('leaves a run the reading pane started on the original email to that pane when the reply pane opens the chat', () => {
    readingPaneStartsRun('thread-1');

    expect(openInReplyPane('thread-1').canDispatch?.()).toBe(false);
  });

  it('leaves the reading pane a later run of a chat the reply pane ran before', () => {
    rememberChatItem('thread-2', 'compose:');
    readingPaneStartsRun('thread-2');

    expect(openInReplyPane('thread-2').canDispatch?.()).toBe(false);
  });
});
