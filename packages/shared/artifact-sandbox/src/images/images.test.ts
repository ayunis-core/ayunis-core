import { describe, expect, it } from 'vitest';
import { SandboxMessageType } from '../protocol';
import { listenForImages } from './listen';
import { createImageStore } from './store';

const APP_ORIGIN = 'https://app.example';

function deliver(origin: string, images: unknown) {
  window.dispatchEvent(
    new MessageEvent('message', {
      origin,
      data: { type: SandboxMessageType.Images, images },
    }),
  );
}

describe('listenForImages', () => {
  it('takes images only from the app, and only as PNG, JPEG or WebP data URLs', () => {
    const store = createImageStore();
    listenForImages({ appOrigin: APP_ORIGIN }, store);

    deliver('https://evil.example', [
      { name: 'logo', src: 'data:image/png;base64,AAAA' },
    ]);
    expect(store.getSnapshot().loaded).toBe(false);

    deliver(APP_ORIGIN, [
      { name: 'logo', src: 'data:image/png;base64,AAAA' },
      { name: 'foto', src: 'data:image/jpeg;base64,BBBB' },
      { name: 'vektor', src: 'data:image/svg+xml;base64,PHN2Zz4=' },
      { name: 'web', src: 'https://example.com/rathaus.jpg' },
      { name: 'fehlt', src: null },
    ]);
    const snapshot = store.getSnapshot();
    expect(snapshot.get('logo')).toEqual({
      status: 'ready',
      src: 'data:image/png;base64,AAAA',
    });
    expect(snapshot.get('foto').status).toBe('ready');
    for (const name of ['vektor', 'web', 'fehlt']) {
      expect(snapshot.get(name)).toEqual({ status: 'unavailable', src: null });
    }
  });
});
