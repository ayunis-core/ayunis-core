import { WELCOME_VIDEO, useWelcomeVideo } from '@/widgets/welcome-video-dialog';
import { useOnboardingStage } from '@/features/onboarding-stage';
import { useWelcomeOrgSetup } from '@/pages/new-chat/hooks/useWelcomeOrgSetup';
import type { NewChatOnboarding } from '@/pages/new-chat/model/new-chat-onboarding';

/** The user's onboarding stage, and the welcome a new user gets. */
export function useNewChatOnboarding(userName: string): NewChatOnboarding {
  const stage = useOnboardingStage(true);
  const { markSeen } = useWelcomeVideo();
  const orgSetup = useWelcomeOrgSetup(stage?.orgSetup ?? false);
  if (!stage?.stage) return { hint: null };
  return {
    hint: { stage: stage.stage, modelId: stage.modelId },
    welcome: {
      userName,
      orgName: stage.orgName,
      video: { ...WELCOME_VIDEO, onSeen: () => void markSeen() },
      orgSetup,
    },
  };
}
