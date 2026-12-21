import { describe, expect, it } from 'vitest';
import { disableWebRtc } from './disable-webrtc';

describe('disableWebRtc', () => {
  it('removes every WebRTC constructor for good and leaves other globals alone', () => {
    const target = {
      RTCPeerConnection: class {},
      RTCDataChannel: class {},
      webkitRTCPeerConnection: class {},
      fetch: () => undefined,
    } as Record<string, unknown>;

    disableWebRtc(target as unknown as Window);

    expect(target.RTCPeerConnection).toBeUndefined();
    expect(target.RTCDataChannel).toBeUndefined();
    expect(target.webkitRTCPeerConnection).toBeUndefined();
    expect(() => {
      target.RTCPeerConnection = class {};
    }).toThrow(TypeError);
    expect(typeof target.fetch).toBe('function');
  });
});
