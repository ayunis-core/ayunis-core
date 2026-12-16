import { useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  buildSandboxSrcdoc,
  SandboxMessageType,
  sandboxWindow,
  type ColorScheme,
  type SandboxDataset,
} from '@ayunis/artifact-sandbox/srcdoc';
import runtimeUrl from '@ayunis/artifact-sandbox/runtime?url';
import { cn } from '@ayunis/ui/lib/cn';
import { Button } from '@ayunis/ui/components/button';
import { Wrench } from 'lucide-react';
import { useTheme } from '@/features/theme';
import { postToSandbox } from '@/widgets/jsx-artifact-renderer/lib/postToSandbox';

interface JsxRendererProps {
  readonly source: string;
  /** Offers to have the assistant fix a rendering error. */
  readonly onRequestFix?: (error: string) => void;
  readonly isFixDisabled?: boolean;
  /** The datasets of the shown version; undefined while they load. */
  readonly datasets: readonly SandboxDataset[] | undefined;
  readonly className?: string;
  readonly iframeRef?: React.RefObject<HTMLIFrameElement | null>;
}

function postColorScheme(
  preview: HTMLIFrameElement | null,
  scheme: ColorScheme,
): void {
  postToSandbox(preview, { type: SandboxMessageType.ColorScheme, scheme });
}

/**
 * The data goes to whatever document is in the sandbox frame; the wrapper's
 * `frame-src 'none'` keeps that the artifact's own document.
 */
function postDatasets(
  preview: HTMLIFrameElement | null,
  datasets: readonly SandboxDataset[] | undefined,
): void {
  if (!datasets) return;
  postToSandbox(preview, { type: SandboxMessageType.Data, datasets });
}

export function JsxRenderer({
  source,
  onRequestFix,
  isFixDisabled = false,
  datasets,
  className,
  iframeRef: externalRef,
}: JsxRendererProps) {
  const { t, i18n } = useTranslation('artifacts');
  const internalRef = useRef<HTMLIFrameElement>(null);
  const iframeRef = externalRef ?? internalRef;
  const [error, setError] = useState<string | null>(null);
  const { resolvedTheme } = useTheme();

  // A new source mounts a new sandbox, which starts in the current mode;
  // later mode changes reach the running sandbox by message instead of
  // reloading it. Resetting the error here, during render, keeps the previous
  // version's error from flashing on the new iframe while it boots.
  // The language only labels the runtime's placeholders, so it is taken
  // at mount like the mode, but not followed.
  const language = i18n.resolvedLanguage ?? i18n.language;
  const [mounted, setMounted] = useState({
    source,
    scheme: resolvedTheme,
    language,
  });
  if (mounted.source !== source) {
    setMounted({ source, scheme: resolvedTheme, language });
    setError(null);
  }

  const srcdoc = useMemo(
    () =>
      buildSandboxSrcdoc({
        source: mounted.source,
        runtimeUrl: new URL(runtimeUrl, window.location.href).href,
        colorScheme: mounted.scheme,
        language: mounted.language,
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

  // Data that arrives before the sandbox listens is sent again when it asks.
  const datasetsRef = useRef(datasets);
  useEffect(() => {
    datasetsRef.current = datasets;
    postDatasets(iframeRef.current, datasets);
  }, [iframeRef, datasets]);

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
      if (data.type === SandboxMessageType.DataRequest) {
        postDatasets(iframeRef.current, datasetsRef.current);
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
        <div className="flex items-start gap-2 border-t border-destructive/30 bg-destructive/10 px-3 py-2">
          <div
            className="max-h-40 flex-1 overflow-auto whitespace-pre-wrap font-mono text-xs text-destructive"
            data-testid="jsx-artifact-error"
          >
            {error}
          </div>
          {onRequestFix && (
            <Button
              variant="outline"
              size="sm"
              disabled={isFixDisabled}
              onClick={() => onRequestFix(error)}
              data-testid="jsx-artifact-fix"
            >
              <Wrench className="mr-1 size-3.5" />
              {t('jsx.fix.action')}
            </Button>
          )}
        </div>
      )}
    </div>
  );
}
