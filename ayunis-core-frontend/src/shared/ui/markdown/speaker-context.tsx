/* eslint-disable react-refresh/only-export-components -- This module exports the cohesive component contract used by its consumers. */
import { createContext, useContext, useMemo } from 'react';
import type { ReactNode } from 'react';

export interface SpeakerEntry {
  /** The speaker's number, as in `{{speaker:N}}` and the transcript. */
  number: number;
  /** Null while unnamed: the speaker shows as "Speaker N". */
  name: string | null;
  /** The name was suggested by the AI and no person has set it yet. */
  suggested?: boolean;
}

export type SpeakerEditRequestHandler = (speaker: SpeakerEntry) => void;

interface SpeakerContextValue {
  speakers: ReadonlyMap<number, SpeakerEntry>;
  onEditRequest?: SpeakerEditRequestHandler;
}

const SpeakerContext = createContext<SpeakerContextValue | null>(null);

interface SpeakerProviderProps {
  readonly speakers: readonly SpeakerEntry[];
  /** When set, the speaker's card offers to rename the speaker. */
  readonly onEditRequest?: SpeakerEditRequestHandler;
  readonly children: ReactNode;
}

/**
 * Provides a recording's speakers to markdown, so `{{speaker:N}}` tokens show
 * the speaker's name. Without a provider the tokens render as literal text.
 */
export function SpeakerProvider({
  speakers,
  onEditRequest,
  children,
}: SpeakerProviderProps) {
  const value = useMemo(
    () => ({
      speakers: new Map(speakers.map((speaker) => [speaker.number, speaker])),
      onEditRequest,
    }),
    [speakers, onEditRequest],
  );
  return (
    <SpeakerContext.Provider value={value}>{children}</SpeakerContext.Provider>
  );
}

export function useSpeakers(): SpeakerContextValue | null {
  return useContext(SpeakerContext);
}
