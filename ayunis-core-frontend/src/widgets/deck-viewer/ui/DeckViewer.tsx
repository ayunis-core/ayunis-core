import type { ArtifactResponseDto } from '@ayunis/api-client';
import { Button } from '@ayunis/ui/components/button';
import { Presentation } from 'lucide-react';
import { useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { VersionHistory } from '@/widgets/artifact-editor';
import { ArtifactPanelHeader } from '@/widgets/artifact-panel-header';
import type { JsxFixAction } from '@/widgets/jsx-artifact-renderer';
import { useArtifactData } from '@/widgets/jsx-artifact-renderer/api/useArtifactData';
import { shortenSandboxError } from '@/widgets/jsx-artifact-renderer/lib/shortenSandboxError';
import { parseDeckSlides } from '@/widgets/deck-viewer/lib/parseDeckSlides';
import { useDeckView } from '@/widgets/deck-viewer/lib/useDeckView';
import { useDeckImages } from '@/widgets/deck-viewer/api/useDeckImages';
import { DeckExportButton } from './DeckExportButton';
import { DeckNavigationBar } from './DeckNavigationBar';
import { DeckPptxExportButton } from './DeckPptxExportButton';
import { DeckRenderer, type SlideError } from './DeckRenderer';

interface DeckViewerProps {
  readonly artifact: ArtifactResponseDto;
  /** Only where a chat can take the request. */
  readonly fix?: JsxFixAction;
  readonly onClose: () => void;
  readonly onBack: () => void;
  readonly showClose?: boolean;
}

function useSlideFix(
  artifact: ArtifactResponseDto,
  version: number,
  fix: JsxFixAction | undefined,
) {
  const { t } = useTranslation('artifacts');
  if (!fix) return undefined;
  return (error: SlideError) =>
    fix.request(
      t('deck.fix.message', {
        title: artifact.title,
        version,
        id: artifact.id,
        position: error.position,
        slideId: error.slideId,
        error: shortenSandboxError(error.message),
        interpolation: { escapeValue: false },
      }),
    );
}

export function DeckViewer({
  artifact,
  fix,
  onClose,
  onBack,
  showClose = true,
}: DeckViewerProps) {
  const { t } = useTranslation('artifacts');
  const [userSelectedVersion, setUserSelectedVersion] = useState<number | null>(
    null,
  );
  const displayedVersionNumber =
    userSelectedVersion ?? artifact.currentVersionNumber;
  const selectedVersion = artifact.versions?.find(
    (v) => v.versionNumber === displayedVersionNumber,
  );
  const content = selectedVersion?.content;
  const slides = useMemo(
    () => (content === undefined ? null : parseDeckSlides(content)),
    [content],
  );
  const { datasets, images: boundImages } = useArtifactData(
    artifact.id,
    selectedVersion?.versionNumber,
  );
  const images = useDeckImages(artifact.id, boundImages);
  const view = useDeckView(slides);
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const requestFix = useSlideFix(artifact, displayedVersionNumber, fix);

  return (
    <div className="flex h-full flex-col overflow-hidden border-l">
      <ArtifactPanelHeader
        title={
          <h3 className="truncate text-sm font-semibold" title={artifact.title}>
            {artifact.title}
          </h3>
        }
        actions={
          slides && (
            <>
              <Button
                variant="outline"
                size="sm"
                disabled={slides.length === 0}
                onClick={view.startPresenting}
                data-testid="deck-present"
              >
                <Presentation className="mr-1 size-3.5" />
                {t('deck.present')}
              </Button>
              <DeckExportButton
                key={displayedVersionNumber}
                iframeRef={iframeRef}
                slideId={view.currentSlideId}
                position={view.current + 1}
                title={artifact.title}
              />
              <DeckPptxExportButton
                key={`pptx-${displayedVersionNumber}`}
                title={artifact.title}
                slides={slides}
                datasets={datasets}
                images={images}
              />
            </>
          )
        }
        onBack={onBack}
        onClose={onClose}
        showClose={showClose}
      />

      {slides ? (
        // Keys pressed in the sandbox arrive as `deck-navigate` instead.
        <div
          className="flex min-h-0 flex-1 flex-col overflow-hidden"
          onKeyDown={view.onKeyDown}
        >
          <div className="min-h-0 flex-1">
            <DeckRenderer
              slides={slides}
              datasets={datasets}
              images={images}
              view={{
                slideId: view.currentSlideId ?? null,
                presenting: view.presenting,
              }}
              onNavigate={view.navigate}
              iframeRef={iframeRef}
              presentationRef={view.presentationRef}
              isFixDisabled={fix?.disabled}
              onRequestFix={requestFix}
            />
          </div>
          <DeckNavigationBar
            current={view.current}
            total={slides.length}
            onStep={(step) => view.navigate({ step })}
          />
        </div>
      ) : (
        <p
          className="flex-1 p-4 text-sm text-muted-foreground"
          data-testid="deck-unreadable"
        >
          {t('deck.unreadable')}
        </p>
      )}

      {artifact.versions && artifact.versions.length > 0 && (
        <VersionHistory
          versions={artifact.versions}
          currentVersionNumber={displayedVersionNumber}
          onSelect={(v) =>
            setUserSelectedVersion(
              v === artifact.currentVersionNumber ? null : v,
            )
          }
        />
      )}
    </div>
  );
}
