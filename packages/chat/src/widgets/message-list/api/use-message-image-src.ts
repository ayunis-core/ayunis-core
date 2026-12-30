import { useEffect, useMemo, useState } from 'react';
import { useChatClient } from '#/engine/runtime/chat-runtime-provider.tsx';

/**
 * `src` for an image the user sent. Where the page can't load it with the
 * session's credentials itself, it is fetched and shown from a blob URL.
 */
export function useMessageImageSrc(
  threadId: string,
  messageId: string,
  index: number,
): string | undefined {
  const client = useChatClient();
  const source = useMemo(
    () => client.messages.image(threadId, messageId, index),
    [client, threadId, messageId, index],
  );
  const [blobUrl, setBlobUrl] = useState<string>();

  useEffect(() => {
    if (source.kind === 'url') return;
    const controller = new AbortController();
    let url: string | undefined;
    source
      .fetch(controller.signal)
      .then((blob) => {
        // An image left before it loaded would keep a URL nobody revokes.
        if (!blob || controller.signal.aborted) return;
        url = URL.createObjectURL(blob);
        setBlobUrl(url);
      })
      .catch(() => undefined);
    return () => {
      controller.abort();
      if (url) URL.revokeObjectURL(url);
    };
  }, [source]);

  return source.kind === 'url' ? source.url : blobUrl;
}
