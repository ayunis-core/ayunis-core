import { createContext, type RefObject } from 'react';
import type { ModelMode } from '@ayunis/api-client/schemas';

export type NewChatModel = { modelId: string } | { mode: ModelMode };

export interface NewChatSelection {
  readonly model: NewChatModel | null;
  readonly isAnonymous: boolean;
  /** False while the composer could not start a chat, e.g. while gated or loading. */
  readonly canStart: boolean;
}

/** What a new chat asks of the composer that starts it. */
export interface NewChatComposerHandle {
  readonly setMessage: (message: string) => void;
  /** Sends a message as if the user had typed it, e.g. a starter prompt. */
  readonly sendMessage: (message: string) => void;
  /** Queues files for the chat, e.g. those of the link that opened it. */
  readonly addFiles: (files: File[]) => void;
}

/** How the new chat around a composer follows it: its selection and a handle on it. */
export interface NewChatLink {
  readonly composer: RefObject<NewChatComposerHandle | null>;
  readonly onSelectionChange: (selection: NewChatSelection) => void;
}

export const NewChatLinkContext = createContext<NewChatLink | null>(null);
