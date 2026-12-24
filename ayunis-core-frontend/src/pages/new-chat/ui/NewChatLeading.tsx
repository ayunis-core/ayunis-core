import { useComposerEnvironment } from '@ayunis/chat/engine';
import { Notices, useNewChat } from '@ayunis/chat/ui';
import { TOUR_TARGET } from '@/widgets/onboarding';
import { useWorkspaces } from '@/features/workspaces';
import type { OnboardingChatState } from '@/pages/new-chat/hooks/useOnboardingChat';
import type { NewChatSelectionState } from '@/pages/new-chat/model/useNewChatSelection';
import { OnboardingHint } from './OnboardingHint';
import { WorkspacePicker } from './WorkspacePicker';

interface NewChatLeadingProps {
  readonly selection: NewChatSelectionState;
  readonly onboarding: OnboardingChatState;
  readonly onCreateWorkspace: () => void;
  readonly onOpenAcademy: () => void;
}

/** What sits above the new chat's composer; the workspace can't change once the chat starts. */
export function NewChatLeading({
  selection,
  onboarding,
  onCreateWorkspace,
  onOpenAcademy,
}: NewChatLeadingProps) {
  const { settling } = useNewChat();
  const { academyGated } = useComposerEnvironment();
  const { workspaces } = useWorkspaces();
  const { chat } = onboarding;
  return (
    <>
      {!settling && (
        <div className="mb-1.5 flex justify-start">
          <WorkspacePicker
            workspaces={workspaces}
            selectedId={selection.workspaceId}
            onSelect={selection.selectWorkspace}
            onCreate={onCreateWorkspace}
            tourTarget={TOUR_TARGET.selectWorkspaceInChat}
          />
        </div>
      )}
      <Notices.AcademyGate className="mb-2" onOpenAcademy={onOpenAcademy} />
      {chat && !settling && (
        <OnboardingHint
          className="mb-2"
          stage={chat.stage}
          disabled={academyGated}
          onStart={() => onboarding.requestOnboarding(chat)}
        />
      )}
    </>
  );
}
