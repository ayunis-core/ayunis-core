import { createContext, useContext, type ReactNode } from 'react';
import type { ChatClient } from './chat-client';

const ChatClientContext = createContext<ChatClient | null>(null);

export function ChatClientProvider({
  client,
  children,
}: Readonly<{ client: ChatClient; children: ReactNode }>) {
  return (
    <ChatClientContext.Provider value={client}>
      {children}
    </ChatClientContext.Provider>
  );
}

export function useChatClient(): ChatClient {
  const client = useContext(ChatClientContext);
  if (!client) throw new Error('Render the chat inside a ChatClientProvider');
  return client;
}
