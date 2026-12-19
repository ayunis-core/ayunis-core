const WEBRTC_GLOBAL = /^(webkit|moz)?RTC/;

/**
 * `connect-src` does not cover WebRTC, and no shipping browser enforces a CSP
 * directive that does, so the constructors are removed before artifact code
 * runs. Non-configurable, so the code cannot restore them in this realm.
 */
export function disableWebRtc(target: Window): void {
  for (const name of Object.getOwnPropertyNames(target)) {
    if (!WEBRTC_GLOBAL.test(name)) continue;
    Object.defineProperty(target, name, {
      value: undefined,
      writable: false,
      enumerable: false,
      configurable: false,
    });
  }
}
