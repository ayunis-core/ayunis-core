import { createContext, useContext } from 'react';
import type { ChatNavigationTarget } from '#/shared/config/chat-config.ts';

/** What the host does when the user acts on the thread's parts. */
export interface ThreadEvents {
  readonly onOpenArtifact?: (artifactId: string) => void;
  readonly onMessageCopied?: (role: 'user' | 'assistant') => void;
  readonly onCodeCopied?: () => void;
  /** Without it, a cited recording offers no link. */
  readonly onNavigate?: (target: ChatNavigationTarget) => void;
  readonly hrefFor?: (target: ChatNavigationTarget) => string;
}

const NO_EVENTS: ThreadEvents = {};

export const ThreadEventsContext = createContext<ThreadEvents>(NO_EVENTS);

export function useThreadEvents(): ThreadEvents {
  return useContext(ThreadEventsContext);
}
