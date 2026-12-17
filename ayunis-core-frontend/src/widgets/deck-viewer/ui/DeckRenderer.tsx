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
import { Button } from '@ayunis/ui/components/button';
import { Wrench } from 'lucide-react';
import { useTheme } from '@/features/theme';
import { postToSandbox } from '@/widgets/jsx-artifact-renderer/lib/postToSandbox';
import { shortenSandboxError } from '@/widgets/jsx-artifact-renderer/lib/shortenSandboxError';

/** A slide that reported a rendering error, with its 1-based position. */
export interface SlideError {
  readonly slideId: string;
  readonly position: number;
  readonly message: string;
}

interface DeckRendererProps {
  readonly slides: readonly SandboxSlide[];
  /** The datasets of the shown version; undefined while they load. */
  readonly datasets: readonly SandboxDataset[] | undefined;
  /** Offers to have the assistant fix a slide's rendering error. */
  readonly onRequestFix?: (error: SlideError) => void;
  readonly isFixDisabled?: boolean;
}

function postDatasets(
  preview: HTMLIFrameElement | null,
  datasets: readonly SandboxDataset[] | undefined,
): void {
  if (!datasets) return;
  postToSandbox(preview, { type: SandboxMessageType.Data, datasets });
}

function SlideErrorList({
  errors,
  onRequestFix,
  isFixDisabled,
}: {
  readonly errors: readonly SlideError[];
  readonly onRequestFix: (error: SlideError) => void;
  readonly isFixDisabled: boolean;
}) {
  const { t } = useTranslation('artifacts');
  return (
    <div className="max-h-48 overflow-auto border-t border-destructive/30 bg-destructive/10">
      {errors.map((error) => (
        <div
          key={error.slideId}
          className="flex items-start gap-2 px-3 py-2"
          data-testid="deck-slide-error"
          data-slide-id={error.slideId}
        >
          <div className="min-w-0 flex-1 text-xs text-destructive">
            <div className="font-semibold">
              {t('deck.slideError', { position: error.position })}
            </div>
            <div className="line-clamp-3 whitespace-pre-wrap font-mono">
              {shortenSandboxError(error.message)}
            </div>
          </div>
          <Button
            variant="outline"
            size="sm"
            disabled={isFixDisabled}
            onClick={() => onRequestFix(error)}
            data-testid="deck-slide-fix"
          >
            <Wrench className="mr-1 size-3.5" />
            {t('jsx.fix.action')}
          </Button>
        </div>
      ))}
    </div>
  );
}

/**
 * Renders a deck's slides one below the other in the sandbox's deck mode.
 * Each slide shows its own errors on its stage; where the assistant can fix
 * them, the slides with an error are listed below the frame with the fix
 * action. An error the sandbox can't name a slide for is shown on its own.
 */
export function DeckRenderer({
  slides,
  datasets,
  onRequestFix,
  isFixDisabled = false,
}: DeckRendererProps) {
  const { t, i18n } = useTranslation('artifacts');
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const [deckError, setDeckError] = useState<string | null>(null);
  const [slideErrors, setSlideErrors] = useState<ReadonlyMap<string, string>>(
    new Map(),
  );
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
    setSlideErrors(new Map());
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
    // A slide keeps its first error; it is the one its stage shows.
    const recordError = (message: string, slideId: unknown) => {
      if (slideId === undefined) {
        setDeckError(message);
      } else if (typeof slideId === 'string') {
        setSlideErrors((errors) =>
          errors.has(slideId) ? errors : new Map(errors).set(slideId, message),
        );
      }
    };
    const handler = (event: MessageEvent) => {
      if (event.origin !== 'null') return;
      if (event.source !== sandboxWindow(iframeRef.current)) return;
      const data = event.data as {
        type?: string;
        message?: string;
        slideId?: unknown;
      };
      if (
        data.type === SandboxMessageType.Error &&
        typeof data.message === 'string'
      ) {
        recordError(data.message, data.slideId);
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

  const listedErrors = mounted.slides.flatMap((slide, index) => {
    const message = slideErrors.get(slide.id);
    return message === undefined
      ? []
      : [{ slideId: slide.id, position: index + 1, message }];
  });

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
      {onRequestFix && listedErrors.length > 0 && (
        <SlideErrorList
          errors={listedErrors}
          onRequestFix={onRequestFix}
          isFixDisabled={isFixDisabled}
        />
      )}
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
