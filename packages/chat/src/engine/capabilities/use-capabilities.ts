import type { ChatCapabilities } from '#/engine/client/chat-client.ts';
import { useSessionData } from '#/engine/client/use-session-data.ts';

const NONE: ChatCapabilities = {
  documentUploads: false,
  voice: false,
  readAloud: false,
  modelChoice: false,
};

/** What the session may use; nothing until it is known or when it can't be. */
export function useCapabilities(): ChatCapabilities {
  return useSessionData('capabilities').data ?? NONE;
}
