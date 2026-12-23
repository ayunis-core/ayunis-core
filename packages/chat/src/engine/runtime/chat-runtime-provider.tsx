import {
  createContext,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from 'react';
import type { ChatClient } from '#/engine/client/chat-client.ts';
import type { ChatDraftStorage } from '#/engine/drafts/use-chat-draft.ts';
import { createChatRuntime, type ChatRuntime } from './chat-runtime';

const ChatRuntimeContext = createContext<ChatRuntime | null>(null);

export type ChatRuntimeProviderProps = (
  | {
      readonly client: ChatClient;
      readonly drafts?: ChatDraftStorage;
      readonly runtime?: never;
    }
  | {
      /** A runtime the host also drives outside React, e.g. on sign-out. */
      readonly runtime: ChatRuntime;
      readonly client?: never;
      readonly drafts?: never;
    }
) & { readonly children: ReactNode };

/**
 * The session's chat, once per app or pane. Mount it with a `key` that
 * changes with the principal; a runtime it created ends with it.
 */
export function ChatRuntimeProvider(props: ChatRuntimeProviderProps) {
  if (props.runtime) {
    return (
      <ChatRuntimeContext.Provider value={props.runtime}>
        {props.children}
      </ChatRuntimeContext.Provider>
    );
  }
  return (
    <OwnedRuntime client={props.client} drafts={props.drafts}>
      {props.children}
    </OwnedRuntime>
  );
}

function OwnedRuntime({
  client,
  drafts,
  children,
}: Readonly<{
  client: ChatClient;
  drafts?: ChatDraftStorage;
  children: ReactNode;
}>) {
  const [runtime] = useState(() => createChatRuntime(client, { drafts }));
  useEffect(() => () => runtime.reset(), [runtime]);
  return (
    <ChatRuntimeContext.Provider value={runtime}>
      {children}
    </ChatRuntimeContext.Provider>
  );
}

export function useChatRuntime(): ChatRuntime {
  const runtime = useContext(ChatRuntimeContext);
  if (!runtime) throw new Error('Render the chat inside a ChatRuntimeProvider');
  return runtime;
}

export function useChatClient(): ChatClient {
  return useChatRuntime().client;
}
