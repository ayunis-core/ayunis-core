import type { ParentChannel } from '../messages';
import { SandboxMessageType, type SandboxDataset } from '../protocol';
import type { DatasetStore } from './store';

function isDataset(value: unknown): value is SandboxDataset {
  if (typeof value !== 'object' || value === null) return false;
  const { name, columns, rows } = value as Record<string, unknown>;
  return (
    typeof name === 'string' &&
    (columns === null || Array.isArray(columns)) &&
    (rows === null || (Array.isArray(rows) && rows.every(Array.isArray)))
  );
}

/**
 * Data reaches the sandbox only by message from the app, which fetches it
 * with the viewer's access; the sandbox itself has no network. The request
 * covers data the app had before this listener existed.
 */
export function listenForData(
  channel: ParentChannel,
  store: DatasetStore,
): void {
  window.addEventListener('message', (event: MessageEvent<unknown>) => {
    if (event.origin !== channel.appOrigin) return;
    const data = event.data as { type?: unknown; datasets?: unknown } | null;
    if (data?.type !== SandboxMessageType.Data) return;
    if (!Array.isArray(data.datasets)) return;
    store.receive(data.datasets.filter(isDataset));
  });
  channel.requestData();
}
