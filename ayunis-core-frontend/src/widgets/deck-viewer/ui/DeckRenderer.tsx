import { useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  buildSandboxSrcdoc,
  SandboxMessageType,
  sandboxWindow,
  type SandboxDataset,
  type SandboxSlide,
} from '@ayunis/artifact-sandbox/srcdoc';
import runtimeUrl from '@ayunis/artifact-sandbox/runtime?url';
import { useTheme } from '@/features/theme';
import { postToSandbox } from '@/widgets/jsx-artifact-renderer/lib/postToSandbox';

interface DeckRendererProps {
  readonly slides: readonly SandboxSlide[];
  /** The datasets of the shown version; undefined while they load. */
  readonly datasets: readonly SandboxDataset[] | undefined;
}

function postDatasets(
  preview: HTMLIFrameElement | null,
  datasets: readonly SandboxDataset[] | undefined,
): void {
  if (!datasets) return;
  postToSandbox(preview, { type: SandboxMessageType.Data, datasets });
}

/**
 * Renders a deck's slides one below the other in the sandbox's deck mode.
 * Each slide shows its own errors on its stage; only an error the sandbox
 * can't name a slide for is shown below the frame.
 */
export function DeckRenderer({ slides, datasets }: DeckRendererProps) {
  const { t, i18n } = useTranslation('artifacts');
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const [deckError, setDeckError] = useState<string | null>(null);
  const { resolvedTheme } = useTheme();

  // Like JsxRenderer: new slides mount a new sandbox, which starts in the
  // current mode and language; later mode changes arrive by message.
  const language = i18n.resolvedLanguage ?? i18n.language;
  const [mounted, setMounted] = useState({
    slides,
    scheme: resolvedTheme,
    language,
    key: 0,
  });
  if (mounted.slides !== slides) {
    setMounted({
      slides,
      scheme: resolvedTheme,
      language,
      key: mounted.key + 1,
    });
    setDeckError(null);
  }

  const srcdoc = useMemo(
    () =>
      buildSandboxSrcdoc({
        slides: mounted.slides,
        runtimeUrl: new URL(runtimeUrl, window.location.href).href,
        colorScheme: mounted.scheme,
        language: mounted.language,
      }),
    [mounted],
  );

  const schemeRef = useRef(resolvedTheme);
  useEffect(() => {
    schemeRef.current = resolvedTheme;
    postToSandbox(iframeRef.current, {
      type: SandboxMessageType.ColorScheme,
      scheme: resolvedTheme,
    });
  }, [resolvedTheme]);

  const datasetsRef = useRef(datasets);
  useEffect(() => {
    datasetsRef.current = datasets;
    postDatasets(iframeRef.current, datasets);
  }, [datasets]);

  useEffect(() => {
    const handler = (event: MessageEvent) => {
      if (event.origin !== 'null') return;
      if (event.source !== sandboxWindow(iframeRef.current)) return;
      const data = event.data as {
        type?: string;
        message?: string;
        slideId?: string;
      };
      if (
        data.type === SandboxMessageType.Error &&
        typeof data.message === 'string' &&
        data.slideId === undefined
      ) {
        setDeckError(data.message);
      }
      if (data.type === SandboxMessageType.DataRequest) {
        postDatasets(iframeRef.current, datasetsRef.current);
      }
      if (data.type === SandboxMessageType.Ready) {
        postToSandbox(iframeRef.current, {
          type: SandboxMessageType.ColorScheme,
          scheme: schemeRef.current,
        });
      }
    };
    window.addEventListener('message', handler);
    return () => window.removeEventListener('message', handler);
  }, []);

  return (
    <div className="flex h-full flex-col">
      <iframe
        ref={iframeRef}
        key={mounted.key}
        title={t('deck.sandboxTitle')}
        sandbox="allow-scripts"
        srcDoc={srcdoc}
        data-testid="deck-preview"
        className="w-full flex-1 border-0 bg-muted"
      />
      {deckError && (
        <div
          className="max-h-40 overflow-auto whitespace-pre-wrap border-t border-destructive/30 bg-destructive/10 px-3 py-2 font-mono text-xs text-destructive"
          data-testid="deck-error"
        >
          {deckError}
        </div>
      )}
    </div>
  );
}
