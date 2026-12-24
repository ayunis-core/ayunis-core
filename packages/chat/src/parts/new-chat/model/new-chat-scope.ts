import { createContext, useContext, type RefObject } from 'react';
import type {
  NewChatComposerHandle,
  NewChatSelection,
} from '#/parts/composer/index.ts';
import type { NewChatBackdropPhase } from '#/parts/new-chat/ui/NewChatBackdrop.tsx';

export type NewChatLayout = 'page' | 'narrow';

export type NewChatPhase = NewChatBackdropPhase | 'hidden';

/** What the parts of a new chat share. */
export interface NewChatScope {
  readonly layout: NewChatLayout;
  /** From the first send until the created chat replaces the new chat. */
  readonly settling: boolean;
  /** What the new chat's composer would start the chat with. */
  readonly selection: NewChatSelection;
  /** The new chat's composer, e.g. to send a starter prompt through it. */
  readonly composer: RefObject<NewChatComposerHandle | null>;
  readonly backdrop: {
    readonly phase: NewChatPhase;
    readonly hide: () => void;
  };
}

export const NewChatScopeContext = createContext<NewChatScope | null>(null);

/** The surrounding new chat: its layout, whether it settles, and its composer. */
export function useNewChat(): NewChatScope {
  const scope = useContext(NewChatScopeContext);
  if (!scope) throw new Error('Render the new-chat parts inside NewChat.Root');
  return scope;
}
