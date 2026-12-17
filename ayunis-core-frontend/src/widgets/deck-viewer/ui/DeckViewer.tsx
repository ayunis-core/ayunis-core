import type { ArtifactResponseDto } from '@ayunis/api-client';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { VersionHistory } from '@/widgets/artifact-editor';
import { ArtifactPanelHeader } from '@/widgets/artifact-panel-header';
import { useArtifactData } from '@/widgets/jsx-artifact-renderer/api/useArtifactData';
import { parseDeckSlides } from '@/widgets/deck-viewer/lib/parseDeckSlides';
import { DeckRenderer } from './DeckRenderer';

interface DeckViewerProps {
  readonly artifact: ArtifactResponseDto;
  readonly onClose: () => void;
  readonly onBack: () => void;
  readonly showClose?: boolean;
}

export function DeckViewer({
  artifact,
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
  const { datasets } = useArtifactData(
    artifact.id,
    selectedVersion?.versionNumber,
  );

  return (
    <div className="flex h-full flex-col overflow-hidden border-l">
      <ArtifactPanelHeader
        title={
          <h3 className="truncate text-sm font-semibold" title={artifact.title}>
            {artifact.title}
          </h3>
        }
        onBack={onBack}
        onClose={onClose}
        showClose={showClose}
      />

      <div className="flex-1 overflow-hidden">
        {slides ? (
          <DeckRenderer slides={slides} datasets={datasets} />
        ) : (
          <p
            className="p-4 text-sm text-muted-foreground"
            data-testid="deck-unreadable"
          >
            {t('deck.unreadable')}
          </p>
        )}
      </div>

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
