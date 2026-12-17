import type { ParentChannel } from '../messages';
import { SandboxMessageType, type SandboxImage } from '../protocol';
import type { ImageStore } from './store';

// The frame's policy loads images from `data:` URLs only, so nothing else is
// taken; SVG is left out, as it can carry script.
const IMAGE_DATA_URL = /^data:image\/(png|jpeg|webp);base64,/;

function isImage(value: unknown): value is SandboxImage {
  if (typeof value !== 'object' || value === null) return false;
  const { name, src } = value as Record<string, unknown>;
  return (
    typeof name === 'string' &&
    (src === null || (typeof src === 'string' && IMAGE_DATA_URL.test(src)))
  );
}

/**
 * A deck's images reach the sandbox only by message from the app, which
 * fetches them with the viewer's access. The app sends them in answer to the
 * sandbox's data request, so this listens before that request goes out.
 */
export function listenForImages(
  channel: Pick<ParentChannel, 'appOrigin'>,
  store: ImageStore,
): void {
  window.addEventListener('message', (event: MessageEvent<unknown>) => {
    if (event.origin !== channel.appOrigin) return;
    const data = event.data as { type?: unknown; images?: unknown } | null;
    if (data?.type !== SandboxMessageType.Images) return;
    if (!Array.isArray(data.images)) return;
    store.receive(data.images.filter(isImage));
  });
}
