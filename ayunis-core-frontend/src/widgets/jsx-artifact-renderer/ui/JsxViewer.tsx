import type { ArtifactResponseDto } from '@ayunis/api-client';
import { useRef, useState } from 'react';
import { JsxRenderer } from './JsxRenderer';
import { JsxExportButton } from './JsxExportButton';
import { useArtifactData } from '@/widgets/jsx-artifact-renderer/api/useArtifactData';
import { VersionHistory } from '@/widgets/artifact-editor';
import { ArtifactPanelHeader } from '@/widgets/artifact-panel-header';

interface JsxViewerProps {
  readonly artifact: ArtifactResponseDto;
  readonly onClose: () => void;
  readonly onBack: () => void;
  readonly showClose?: boolean;
}

export function JsxViewer({
  artifact,
  onClose,
  onBack,
  showClose = true,
}: JsxViewerProps) {
  const [userSelectedVersion, setUserSelectedVersion] = useState<number | null>(
    null,
  );
  const iframeRef = useRef<HTMLIFrameElement>(null);

  const displayedVersionNumber =
    userSelectedVersion ?? artifact.currentVersionNumber;

  const selectedVersion = artifact.versions?.find(
    (v) => v.versionNumber === displayedVersionNumber,
  );

  const source = selectedVersion?.content ?? '';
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
        actions={
          // Keyed like the iframe: a new source mounts a new sandbox, so
          // readiness and any pending export start over.
          <JsxExportButton
            key={source}
            iframeRef={iframeRef}
            fileName={artifact.title}
          />
        }
        onBack={onBack}
        onClose={onClose}
        showClose={showClose}
      />

      <div className="flex-1 overflow-hidden">
        <JsxRenderer
          source={source}
          datasets={datasets}
          iframeRef={iframeRef}
        />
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
