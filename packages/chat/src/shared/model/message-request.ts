import { createContext } from 'react';

/** How an answer's button sends a message in the user's name. */
export interface MessageRequest {
  /** False while an answer runs or the chat can't take a message. */
  readonly canSend: boolean;
  readonly send: (text: string) => void;
}

const UNAVAILABLE: MessageRequest = { canSend: false, send: () => undefined };

export const MessageRequestContext = createContext<MessageRequest>(UNAVAILABLE);
