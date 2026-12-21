function toBase64(buffer: ArrayBuffer): string {
  let binary = '';
  for (const byte of new Uint8Array(buffer))
    binary += String.fromCharCode(byte);
  return btoa(binary);
}

/**
 * Adds a second policy that lets exactly one inline script run: the
 * artifact's own. Frames the artifact code creates inherit both policies, so
 * an inline script, event handler or `javascript:` URL in a child frame,
 * which would get WebRTC constructors that `disableWebRtc` never touched,
 * cannot run. The original policy keeps `'unsafe-inline'` because it is
 * written before the code is compiled and its hash is known.
 */
export async function allowOnlyInlineScript(scriptText: string): Promise<void> {
  const digest = await crypto.subtle.digest(
    'SHA-256',
    new TextEncoder().encode(scriptText),
  );
  const policy = document.createElement('meta');
  policy.httpEquiv = 'Content-Security-Policy';
  policy.content = `script-src 'sha256-${toBase64(digest)}'`;
  document.head.appendChild(policy);
}
