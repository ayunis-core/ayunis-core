import { useState } from 'react';

export interface NewChatPinnedSkill {
  readonly id: string;
  readonly name: string;
  /** Absent for a personal skill. */
  readonly workspaceId?: string;
}

/** The workspace and skill the new chat starts with. */
export function useNewChatSelection(initialWorkspaceId: string | undefined) {
  const [workspaceId, setWorkspaceId] = useState<string | null>(
    initialWorkspaceId ?? null,
  );
  const [skill, setSkill] = useState<NewChatPinnedSkill>();
  return {
    workspaceId,
    skill,
    // A skill of another workspace no longer applies; other skills stay.
    selectWorkspace: (id: string | null) => {
      if (skill?.workspaceId && skill.workspaceId !== id) setSkill(undefined);
      setWorkspaceId(id);
    },
    toggleSkill: (picked: NewChatPinnedSkill) =>
      setSkill((current) => (current?.id === picked.id ? undefined : picked)),
    clearSkill: () => setSkill(undefined),
  };
}

export type NewChatSelectionState = ReturnType<typeof useNewChatSelection>;
