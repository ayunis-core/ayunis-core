import { useEffect } from 'react';
import { useNewChat } from '@ayunis/chat/ui';

/** What the link that opened the new chat puts into its composer. */
export interface NewChatPrefill {
  /** A model id or `mode:<mode>` preferred over the user's default. */
  readonly model?: string;
  readonly message?: string;
  readonly files?: readonly File[];
}

export function useNewChatPrefill({ message, files }: NewChatPrefill) {
  const { composer } = useNewChat();
  useEffect(() => {
    if (message) composer.current?.setMessage(message);
  }, [composer, message]);
  useEffect(() => {
    if (files?.length) composer.current?.addFiles([...files]);
  }, [composer, files]);
}
