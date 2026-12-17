import { useEffect, useMemo, useRef, useState, type RefObject } from 'react';
import { useTranslation } from 'react-i18next';
import {
  buildSandboxSrcdoc,
  SandboxMessageType,
  sandboxWindow,
  type DeckNavigation,
  type DeckViewState,
  type SandboxDataset,
  type SandboxImage,
  type SandboxSlide,
} from '@ayunis/artifact-sandbox/srcdoc';
import runtimeUrl from '@ayunis/artifact-sandbox/runtime?url';
import { Button } from '@ayunis/ui/components/button';
import { cn } from '@ayunis/ui/lib/cn';
import { Wrench } from 'lucide-react';
import { useTheme } from '@/features/theme';
import { postToSandbox } from '@/widgets/jsx-artifact-renderer/lib/postToSandbox';
import { shortenSandboxError } from '@/widgets/jsx-artifact-renderer/lib/shortenSandboxError';
import { parseNavigation } from '@/widgets/deck-viewer/lib/deckNavigation';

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
  /** The deck's images; undefined while they load. */
  readonly images: readonly SandboxImage[] | undefined;
  /** What the viewer shows; the sandbox follows it. */
  readonly view: DeckViewState;
  /** A thumbnail click or a key in the sandbox. */
  readonly onNavigate: (request: DeckNavigation) => void;
  readonly iframeRef: RefObject<HTMLIFrameElement | null>;
  /** The element presentation mode shows full screen: the sandbox alone. */
  readonly presentationRef: RefObject<HTMLDivElement | null>;
  /** Offers to have the assistant fix a slide's rendering error. */
  readonly onRequestFix?: (error: SlideError) => void;
  readonly isFixDisabled?: boolean;
}

function postView(preview: HTMLIFrameElement | null, view: DeckViewState) {
  postToSandbox(preview, {
    type: SandboxMessageType.DeckView,
    slideId: view.slideId,
    presenting: view.presenting,
  });
}

function postDatasets(
  preview: HTMLIFrameElement | null,
  datasets: readonly SandboxDataset[] | undefined,
): void {
  if (!datasets) return;
  postToSandbox(preview, { type: SandboxMessageType.Data, datasets });
}

function postImages(
  preview: HTMLIFrameElement | null,
  images: readonly SandboxImage[] | undefined,
): void {
  if (!images) return;
  postToSandbox(preview, { type: SandboxMessageType.Images, images });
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
 * Shows a deck in the sandbox's viewer: thumbnails and the current slide, or
 * the current slide alone while presenting. Each slide shows its own errors
 * on its stage; where the assistant can fix them, the slides with an error
 * are listed below the frame with the fix action. An error the sandbox
 * can't name a slide for is shown on its own.
 */
export function DeckRenderer({
  slides,
  datasets,
  images,
  view,
  onNavigate,
  iframeRef,
  presentationRef,
  onRequestFix,
  isFixDisabled = false,
}: DeckRendererProps) {
  const { t, i18n } = useTranslation('artifacts');
  const [deckError, setDeckError] = useState<string | null>(null);
  const [slideErrors, setSlideErrors] = useState<ReadonlyMap<string, string>>(
    new Map(),
  );
  const { resolvedTheme } = useTheme();

  // Like JsxRenderer: new slides mount a new sandbox, which starts in the
  // current mode, language and view; later changes arrive by message.
  const language = i18n.resolvedLanguage ?? i18n.language;
  const [mounted, setMounted] = useState({
    slides,
    scheme: resolvedTheme,
    language,
    view,
    key: 0,
  });
  if (mounted.slides !== slides) {
    setMounted({
      slides,
      scheme: resolvedTheme,
      language,
      view,
      key: mounted.key + 1,
    });
    setDeckError(null);
    setSlideErrors(new Map());
  }

  const srcdoc = useMemo(
    () =>
      buildSandboxSrcdoc({
        slides: mounted.slides,
        viewer: mounted.view,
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
  }, [iframeRef, resolvedTheme]);

  const datasetsRef = useRef(datasets);
  useEffect(() => {
    datasetsRef.current = datasets;
    postDatasets(iframeRef.current, datasets);
  }, [iframeRef, datasets]);

  const imagesRef = useRef(images);
  useEffect(() => {
    imagesRef.current = images;
    postImages(iframeRef.current, images);
  }, [iframeRef, images]);

  // A view sent while the sandbox starts may be lost, so it is sent again
  // when the sandbox asks for data and when slides report ready.
  const { slideId, presenting } = view;
  const viewRef = useRef(view);
  useEffect(() => {
    viewRef.current = { slideId, presenting };
    postView(iframeRef.current, viewRef.current);
  }, [iframeRef, slideId, presenting]);

  // A new version replaces the frame, and the keys lose the focus they had
  // in it; while presenting, they get it back.
  useEffect(() => {
    if (
      viewRef.current.presenting &&
      document.activeElement === document.body
    ) {
      presentationRef.current?.focus();
    }
  }, [presentationRef, mounted.key]);

  const navigateRef = useRef(onNavigate);
  useEffect(() => {
    navigateRef.current = onNavigate;
  }, [onNavigate]);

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
        step?: unknown;
        exit?: unknown;
      };
      if (
        data.type === SandboxMessageType.Error &&
        typeof data.message === 'string'
      ) {
        recordError(data.message, data.slideId);
      }
      if (data.type === SandboxMessageType.DataRequest) {
        postDatasets(iframeRef.current, datasetsRef.current);
        postImages(iframeRef.current, imagesRef.current);
        postView(iframeRef.current, viewRef.current);
      }
      if (data.type === SandboxMessageType.Ready) {
        postToSandbox(iframeRef.current, {
          type: SandboxMessageType.ColorScheme,
          scheme: schemeRef.current,
        });
        postView(iframeRef.current, viewRef.current);
      }
      if (data.type === SandboxMessageType.DeckNavigate) {
        const request = parseNavigation(data);
        if (request) navigateRef.current(request);
      }
    };
    window.addEventListener('message', handler);
    return () => window.removeEventListener('message', handler);
  }, [iframeRef]);

  const listedErrors = mounted.slides.flatMap((slide, index) => {
    const message = slideErrors.get(slide.id);
    return message === undefined
      ? []
      : [{ slideId: slide.id, position: index + 1, message }];
  });

  return (
    <div className="flex h-full flex-col">
      <div
        ref={presentationRef}
        tabIndex={-1}
        className={cn(
          'min-h-0 flex-1 outline-none',
          presenting && 'fixed inset-0 z-50 bg-black',
        )}
        data-testid="deck-presentation"
      >
        <iframe
          ref={iframeRef}
          key={mounted.key}
          title={t('deck.sandboxTitle')}
          sandbox="allow-scripts"
          srcDoc={srcdoc}
          data-testid="deck-preview"
          className="block size-full border-0 bg-muted"
        />
      </div>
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
