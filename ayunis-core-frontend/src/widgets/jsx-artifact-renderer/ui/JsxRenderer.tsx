import { useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  buildSandboxSrcdoc,
  SandboxMessageType,
  sandboxWindow,
  type ColorScheme,
} from '@ayunis/artifact-sandbox/srcdoc';
import runtimeUrl from '@ayunis/artifact-sandbox/runtime?url';
import { cn } from '@ayunis/ui/lib/cn';
import { useTheme } from '@/features/theme';

interface JsxRendererProps {
  readonly source: string;
  readonly className?: string;
  readonly iframeRef?: React.RefObject<HTMLIFrameElement | null>;
}

function postColorScheme(
  preview: HTMLIFrameElement | null,
  scheme: ColorScheme,
): void {
  // Sandboxed srcdoc iframes have a null origin, so '*' is the only usable target.
  // eslint-disable-next-line sonarjs/post-message -- srcdoc sandbox has null origin; no specific target origin exists
  sandboxWindow(preview)?.postMessage(
    { type: SandboxMessageType.ColorScheme, scheme },
    '*',
  );
}

export function JsxRenderer({
  source,
  className,
  iframeRef: externalRef,
}: JsxRendererProps) {
  const { t } = useTranslation('artifacts');
  const internalRef = useRef<HTMLIFrameElement>(null);
  const iframeRef = externalRef ?? internalRef;
  const [error, setError] = useState<string | null>(null);
  const { resolvedTheme } = useTheme();

  // A new source mounts a new sandbox, which starts in the current mode;
  // later mode changes reach the running sandbox by message instead of
  // reloading it. Resetting the error here, during render, keeps the previous
  // version's error from flashing on the new iframe while it boots.
  const [mounted, setMounted] = useState({ source, scheme: resolvedTheme });
  if (mounted.source !== source) {
    setMounted({ source, scheme: resolvedTheme });
    setError(null);
  }

  const srcdoc = useMemo(
    () =>
      buildSandboxSrcdoc({
        source: mounted.source,
        runtimeUrl: new URL(runtimeUrl, window.location.href).href,
        colorScheme: mounted.scheme,
      }),
    [mounted],
  );

  // A change while the sandbox is still starting may not reach it, so the
  // current mode is sent again when it reports ready.
  const schemeRef = useRef(resolvedTheme);
  useEffect(() => {
    schemeRef.current = resolvedTheme;
    postColorScheme(iframeRef.current, resolvedTheme);
  }, [iframeRef, resolvedTheme]);

  useEffect(() => {
    const handler = (event: MessageEvent) => {
      // The sandbox has no allow-same-origin, so its messages carry the
      // opaque origin "null"; the source check pins them to our iframe.
      if (event.origin !== 'null') return;
      if (event.source !== sandboxWindow(iframeRef.current)) return;
      const data = event.data as { type?: string; message?: string };
      if (
        data.type === SandboxMessageType.Error &&
        typeof data.message === 'string'
      ) {
        setError(data.message);
      }
      if (data.type === SandboxMessageType.Ready) {
        setError(null);
        postColorScheme(iframeRef.current, schemeRef.current);
      }
    };
    window.addEventListener('message', handler);
    return () => window.removeEventListener('message', handler);
  }, [iframeRef]);

  return (
    <div className={cn('flex h-full flex-col', className)}>
      <iframe
        ref={iframeRef}
        key={mounted.source}
        title={t('jsx.sandboxTitle')}
        sandbox="allow-scripts"
        srcDoc={srcdoc}
        data-testid="jsx-artifact-preview"
        className="flex-1 w-full border-0 bg-background"
      />
      {error && (
        <div className="border-t border-destructive/30 bg-destructive/10 px-3 py-2 text-xs text-destructive max-h-40 overflow-auto whitespace-pre-wrap font-mono">
          {error}
        </div>
      )}
    </div>
  );
}
