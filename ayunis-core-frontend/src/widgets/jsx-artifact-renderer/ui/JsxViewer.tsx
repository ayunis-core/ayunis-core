import type { ArtifactResponseDto } from '@ayunis/api-client';
import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { JsxRenderer } from './JsxRenderer';
import { JsxExportButton } from './JsxExportButton';
import { useArtifactData } from '@/widgets/jsx-artifact-renderer/api/useArtifactData';
import { shortenSandboxError } from '@/widgets/jsx-artifact-renderer/lib/shortenSandboxError';
import { VersionHistory } from '@/widgets/artifact-editor';
import { ArtifactPanelHeader } from '@/widgets/artifact-panel-header';

export interface JsxFixAction {
  /** Sends the prefilled message to the chat. */
  readonly request: (message: string) => void;
  readonly disabled: boolean;
}

interface JsxViewerProps {
  readonly artifact: ArtifactResponseDto;
  /** Only where a chat can take the request. */
  readonly fix?: JsxFixAction;
  readonly onClose: () => void;
  readonly onBack: () => void;
  readonly showClose?: boolean;
}

export function JsxViewer({
  artifact,
  fix,
  onClose,
  onBack,
  showClose = true,
}: JsxViewerProps) {
  const [userSelectedVersion, setUserSelectedVersion] = useState<number | null>(
    null,
  );
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const { t } = useTranslation('artifacts');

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
          isFixDisabled={fix?.disabled}
          onRequestFix={
            fix &&
            ((error) =>
              fix.request(
                t('jsx.fix.message', {
                  title: artifact.title,
                  version: displayedVersionNumber,
                  id: artifact.id,
                  error: shortenSandboxError(error),
                  interpolation: { escapeValue: false },
                }),
              ))
          }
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
