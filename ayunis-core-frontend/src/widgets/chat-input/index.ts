export {
  WEB_CHAT_DRAFTS,
  WEB_CHAT_TOUR_TARGETS,
} from './model/web-chat-config';
export { useWebChatEvents } from './model/useWebChatEvents';
export { useChatResourceSelection } from './model/useChatResourceSelection';
export {
  useWebIntegrations,
  useWebKnowledgeBases,
} from './api/useWebResourceMenus';
export { CHAT_INPUT_TEXT_INSET_CLASS } from './model/text-inset';

export {
  type ComposerModels,
  useComposerEnvironment,
  useComposerModels,
} from '@/widgets/chat-input/api/composer-data';
export {
  type ComposerFeatures,
  type ComposerModelControl,
  type ConfiguredComposerRef,
} from '@/widgets/chat-input/model/configured-composer-types';
export { ProcessingGlow } from '@/widgets/chat-input/ui/ProcessingGlow';
export { ConfiguredComposer } from '@/widgets/chat-input/ui/configured-composer';
export {
  type NewChatModel,
  type NewChatSelection,
  type NewChatStart,
  StartComposer,
  type StartComposerHandle,
} from '@/widgets/chat-input/ui/start-composer';
