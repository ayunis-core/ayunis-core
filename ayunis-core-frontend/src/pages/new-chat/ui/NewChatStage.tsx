import { NewChat, useNewChat } from '@ayunis/chat/ui';
import {
  WebComposer,
  newChatStartOptions,
  useNewChatResources,
  type WebSelectedSkill,
} from '@/widgets/chat-input';
import { useNewChatUpdates } from '@/pages/new-chat/api/useNewChatUpdates';
import { useNewChatLinks } from '@/pages/new-chat/hooks/useNewChatLinks';
import {
  useNewChatPrefill,
  type NewChatPrefill,
} from '@/pages/new-chat/hooks/useNewChatPrefill';
import {
  useOnboardingChat,
  type OnboardingChatState,
} from '@/pages/new-chat/hooks/useOnboardingChat';
import type { NewChatOnboarding } from '@/pages/new-chat/model/new-chat-onboarding';
import type { NewChatSelectionState } from '@/pages/new-chat/model/useNewChatSelection';
import { useTimeBasedGreeting } from '@/pages/new-chat/model/useTimeBasedGreeting';
import { NewChatLeading } from './NewChatLeading';
import { NewChatPinnedSkills } from './NewChatPinnedSkills';
import { OnboardingCurtain } from './OnboardingCurtain';
import { UnreadUpdatesPanel } from './UnreadUpdatesPanel';

interface NewChatStageProps {
  readonly selection: NewChatSelectionState;
  readonly onboarding: NewChatOnboarding;
  readonly prefill: NewChatPrefill;
  readonly onCreateWorkspace: () => void;
}

/** A pick can't change while the chat starts with it. */
function useSelectedSkill({
  skill,
  clearSkill,
}: NewChatSelectionState): WebSelectedSkill | undefined {
  const { settling } = useNewChat();
  if (!skill) return undefined;
  return {
    id: skill.id,
    name: skill.name,
    clear: () => {
      if (!settling) clearSkill();
    },
  };
}

function NewChatCurtain({
  onboarding,
}: Readonly<{ onboarding: OnboardingChatState }>) {
  const { curtain, chat } = onboarding;
  if (!curtain) return null;
  return (
    <OnboardingCurtain
      start={curtain}
      welcome={onboarding.welcome}
      canChat={Boolean(chat)}
      onStart={() => chat && onboarding.startOnboarding(chat)}
      onDone={onboarding.closeCurtain}
    />
  );
}

/**
 * Web's new chat inside `NewChat.Root`: the greeting, the workspace picker,
 * the onboarding hint and welcome, Web's composer, the unread tabs and the
 * pinned skills.
 */
export function NewChatStage({
  selection,
  onboarding,
  prefill,
  onCreateWorkspace,
}: NewChatStageProps) {
  const greeting = useTimeBasedGreeting();
  const { settling } = useNewChat();
  const onboardingChat = useOnboardingChat(onboarding);
  const links = useNewChatLinks();
  const resources = useNewChatResources();
  const skill = useSelectedSkill(selection);
  const updates = useNewChatUpdates();
  useNewChatPrefill(prefill);
  return (
    <>
      <NewChatCurtain onboarding={onboardingChat} />
      <NewChat.Backdrop />
      <NewChat.Stage>
        <NewChat.Greeting title={greeting} />
        <NewChat.ComposerStack>
          <NewChatLeading
            selection={selection}
            onboarding={onboardingChat}
            onCreateWorkspace={onCreateWorkspace}
            onOpenAcademy={() => links.onNavigate({ kind: 'academy' })}
          />
          <WebComposer
            knowledgeBases={resources.knowledgeBases}
            integrations={resources.integrations}
            skill={skill}
            initialModel={prefill.model}
            startOptions={newChatStartOptions(
              { workspaceId: selection.workspaceId ?? undefined },
              resources,
            )}
          />
        </NewChat.ComposerStack>
        <UnreadUpdatesPanel
          updates={updates}
          links={links}
          isCollapsed={settling}
        />
        <NewChat.Dock>
          <NewChatPinnedSkills selection={selection} />
        </NewChat.Dock>
      </NewChat.Stage>
    </>
  );
}
