import type { ReactNode } from 'react';
import { act, renderHook } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { ChatRuntimeProvider, createChatRuntime } from '@ayunis/chat/engine';
import { createUserChatClient } from '@ayunis/chat/user-client';
import { createChatPaneSession, useChatPaneSession } from './chat-pane-session';
import type { OfficeAddinSession } from './session';

it('drops cached thread data, unsent drafts, and pending submissions on session reset', () => {
  const session = createChatPaneSession(
    createChatRuntime(createUserChatClient()),
  );
  const { runs, drafts, client } = session.runtime;
  const threadId = 'previous-thread';
  const threadKey = client.keys.thread(threadId);
  const signal = runs.getSessionSignal();

  session.queryClient.setQueryData(threadKey, { id: threadId });
  drafts.write(threadId, 'unsent text');
  runs.startSubmission(threadId, { text: 'sending text' });

  session.reset();

  expect(signal.aborted).toBe(true);
  expect(runs.getPendingSubmission(threadId)).toBeNull();
  expect(session.queryClient.getQueryData(threadKey)).toBeUndefined();
  expect(drafts.read(threadId)).toBe('');
});

it("drops the principal's drafts and the app's session state once when the Office session ends", () => {
  let endSession = () => {};
  const onEnd: OfficeAddinSession['onEnd'] = (listener) => {
    endSession = () => listener('signedOut');
    return () => {
      endSession = () => {};
    };
  };
  const onSessionEnd = vi.fn();
  const runtime = createChatRuntime(createUserChatClient());
  const wrapper = ({ children }: { children: ReactNode }) => (
    <ChatRuntimeProvider runtime={runtime}>{children}</ChatRuntimeProvider>
  );
  const pane = renderHook(() => useChatPaneSession({ onEnd }, onSessionEnd), {
    wrapper,
  });
  runtime.drafts.write('new', 'Unsent draft');

  pane.rerender();
  expect(runtime.drafts.read('new')).toBe('Unsent draft');

  act(() => endSession());

  expect(runtime.drafts.read('new')).toBe('');
  expect(onSessionEnd).toHaveBeenCalledOnce();
  pane.unmount();
  expect(onSessionEnd).toHaveBeenCalledOnce();
});
