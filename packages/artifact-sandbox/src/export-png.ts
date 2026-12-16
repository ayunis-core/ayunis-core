import { toPng } from 'html-to-image';
import { describeError, type ParentChannel } from './messages';
import { SandboxMessageType } from './protocol';

export function listenForPngExport(channel: ParentChannel): void {
  window.addEventListener('message', (event: MessageEvent<unknown>) => {
    if (event.origin !== channel.appOrigin) return;
    const data = event.data as { type?: unknown } | null;
    if (data?.type !== SandboxMessageType.ExportPng) return;
    toPng(document.body, { pixelRatio: 2 })
      .then((dataUrl) => channel.reportPng({ dataUrl }))
      .catch((error: unknown) =>
        channel.reportPng({ error: describeError(error) }),
      );
  });
}
