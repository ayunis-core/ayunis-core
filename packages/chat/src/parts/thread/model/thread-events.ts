import { createContext, useContext } from 'react';
import type { ChatNavigation } from '#/shared/model/chat-navigation.ts';

/** What the host does when the user acts on the thread's parts. */
export interface ThreadEvents extends ChatNavigation {
  readonly onOpenArtifact?: (artifactId: string) => void;
  readonly onMessageCopied?: (role: 'user' | 'assistant') => void;
  readonly onCodeCopied?: () => void;
  /** The image download of a chart started, in an answer or a tool's card. */
  readonly onChartDownloaded?: () => void;
}

const NO_EVENTS: ThreadEvents = {};

export const ThreadEventsContext = createContext<ThreadEvents>(NO_EVENTS);

export function useThreadEvents(): ThreadEvents {
  return useContext(ThreadEventsContext);
}
