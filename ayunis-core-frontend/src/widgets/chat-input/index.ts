export {
  useWebChatEvents,
  type WebChatLinks,
  type WebChatTarget,
} from './model/useWebChatEvents';
export { newChatStartOptions } from './model/new-chat-start';
export {
  useNewChatResources,
  useWebIntegrations,
  useWebKnowledgeBases,
} from './api/useWebResourceMenus';
export { CHAT_INPUT_TEXT_INSET_CLASS } from './model/text-inset';
export { ComposerTourTarget } from './ui/ComposerTourTarget';
export { WebComposer, type WebComposerProps } from './ui/WebComposer';
export type {
  WebIntegrations,
  WebKnowledgeBases,
  WebSelectedSkill,
} from './model/web-resource-menus';
