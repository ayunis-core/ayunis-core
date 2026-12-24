import { PinnedSkills } from '@ayunis/chat/pieces';
import { useNewChat } from '@ayunis/chat/ui';
import { ComposerTourTarget } from '@/widgets/chat-input';
import { TOUR_TARGET } from '@/widgets/onboarding';
import { getHelpCenterUrl } from '@/shared/lib/help-center';
import { useNewChatPinnedSkills } from '@/pages/new-chat/api/useNewChatPinnedSkills';
import type { NewChatSelectionState } from '@/pages/new-chat/model/useNewChatSelection';

const PIN_HELP_PATH =
  'skills/name-and-description/#f%C3%A4higkeiten-anheften--manuelle-aktivierung';

export function NewChatPinnedSkills({
  selection,
}: Readonly<{ selection: NewChatSelectionState }>) {
  const { settling } = useNewChat();
  const pinned = useNewChatPinnedSkills(selection.workspaceId);
  return (
    <ComposerTourTarget name={TOUR_TARGET.pinnedSkills}>
      <PinnedSkills
        skills={pinned.items}
        status={pinned.status}
        helpUrl={getHelpCenterUrl(PIN_HELP_PATH)}
        selectedId={selection.skill?.id}
        disabled={settling}
        onSelect={selection.toggleSkill}
      />
    </ComposerTourTarget>
  );
}
