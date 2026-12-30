/*
 * Pieces only one surface uses that still live in the package, so the
 * surfaces can compose their own screens from the parts. AYC-2693 moves
 * them into their surface and removes this entry point.
 */
export { WorkspacePicker } from '#/features/workspaces/index.ts';
export { PinButton } from '#/shared/ui/conversation-header-controls.tsx';
export {
  HistoryPinButton,
  HistoryWorkspaceButton,
} from '#/widgets/history-list/index.ts';
export {
  ConversationHeader,
  ThreadActionsMenu,
} from '#/widgets/conversation-header/index.ts';
export {
  IntegrationsMenuAction,
  KnowledgeBasesMenuAction,
  SkillBadge,
} from '#/widgets/composer/index.ts';
export { ContextHint } from '#/screens/conversation/index.ts';
export {
  onboardingChat,
  OnboardingCurtain,
  OnboardingHint,
  PinnedSkills,
  UnreadUpdatesPanel,
  writesProfile,
  type OnboardingChat,
} from '#/screens/new-chat/index.ts';
