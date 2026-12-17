import { useCallback, useState } from 'react';

export interface PreviewTurn {
  id: string;
  question: string;
  answer: string;
  source?: string;
}

export interface ChatSession {
  id: string;
  startedAt: number;
  turns: PreviewTurn[];
}

export function useChatSessions() {
  const [sessions, setSessions] = useState<ChatSession[]>([]);
  const [activeId, setActiveId] = useState<string>(() => crypto.randomUUID());
  const [firstId] = useState(activeId);
  const [listed, setListed] = useState(false);
  const save = useCallback(
    (turns: PreviewTurn[]) =>
      setSessions((current) => {
        const known = current.find(({ id }) => id === activeId);
        const session = {
          id: activeId,
          startedAt: known?.startedAt ?? Date.now(),
          turns,
        };
        return [session, ...current.filter(({ id }) => id !== activeId)];
      }),
    [activeId],
  );
  function open(id: string) {
    setActiveId(id);
    setListed(false);
  }
  return {
    sessions,
    activeId,
    isFirst: activeId === firstId,
    active: sessions.find(({ id }) => id === activeId),
    listed,
    save,
    open,
    startNew: () => open(crypto.randomUUID()),
    toggleList: () => setListed((shown) => !shown),
  };
}
