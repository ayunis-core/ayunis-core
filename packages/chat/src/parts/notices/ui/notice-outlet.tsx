import { useEffect, useEffectEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { useChatRuntime, type ChatNotice } from '#/engine/index.ts';
import { showError } from '#/shared/lib/chat-toasts.ts';

/**
 * Shows the notices the session raises, also those of a chat the user has
 * left. Mount it once at the host's root, inside its `ChatRuntimeProvider`.
 */
export function Outlet() {
  const { notices } = useChatRuntime();
  const { t } = useTranslation(['chat', 'common']);
  const show = useEffectEvent(({ ns, key }: ChatNotice) =>
    showError(t(key, { ns })),
  );
  useEffect(() => notices.subscribe(show), [notices]);
  return null;
}
