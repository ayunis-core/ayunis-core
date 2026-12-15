import { useEffect, useRef, type ReactNode } from 'react';
import type { TFunction } from 'i18next';
import type { ToolUseMessageContent } from '@/pages/chat/model/openapi';
import { useTranslation } from 'react-i18next';
import { Check } from 'lucide-react';
import { useCreatedArtifactId } from './useCreatedArtifactId';
import { DocumentWidgetCard } from './DocumentWidgetCard';

// eslint-disable-next-line sonarjs/function-return-type -- intentional: returns JSX or string, both valid ReactNode
function getCreateStatusLabel(
  artifactId: string | null,
  isStreaming: boolean,
  t: TFunction<'chat'>,
): ReactNode {
  if (artifactId) {
    return (
      <span className="flex items-center gap-1">
        <Check className="size-3" />
        {t('chat.tools.create_document.created')}
      </span>
    );
  }
  if (isStreaming) {
    return t('chat.tools.create_document.generating');
  }
  return t('chat.tools.create_document.title');
}

interface CreateDocumentWidgetProps {
  readonly content: ToolUseMessageContent;
  readonly result?: string;
  readonly isStreaming?: boolean;
  readonly threadId: string;
  readonly onOpenArtifact?: (artifactId: string) => void;
}

export default function CreateDocumentWidget({
  content,
  result,
  isStreaming = false,
  threadId,
  onOpenArtifact,
}: CreateDocumentWidgetProps) {
  const { t } = useTranslation('chat');

  // eslint-disable-next-line @typescript-eslint/no-unnecessary-condition -- content.params may be undefined during streaming even if typed as required
  const params = (content.params || {}) as {
    title?: string;
    content?: string;
  };

  const matchedId = useCreatedArtifactId({
    threadId,
    title: params.title,
    type: 'document',
    result,
  });

  useOpenNewDocument({
    content,
    isStreaming,
    result,
    onOpenArtifact,
    matchedId,
  });
  const artifactId =
    isStreaming || (result !== undefined && !creationSucceeded(result))
      ? null
      : matchedId;

  const handleOpen = () => {
    if (artifactId && onOpenArtifact) {
      onOpenArtifact(artifactId);
    }
  };

  const statusLabel = getCreateStatusLabel(artifactId, isStreaming, t);

  return (
    <DocumentWidgetCard
      contentKey={content.name}
      contentId={content.id}
      isStreaming={isStreaming}
      title={params.title || t('chat.tools.create_document.title')}
      statusLabel={statusLabel}
      buttonLabel={t('chat.tools.create_document.openInEditor')}
      artifactId={artifactId}
      onOpen={handleOpen}
    />
  );
}

// Hybrid tools return a display acknowledgement on success and a nonempty error on failure.
function creationSucceeded(result: string) {
  return (
    result === 'Tool has been displayed successfully' ||
    result === 'Document created successfully.' ||
    result.startsWith('Document created successfully. Artifact ID: ')
  );
}

function useOpenNewDocument({
  content,
  isStreaming,
  result,
  onOpenArtifact,
  matchedId,
}: Omit<CreateDocumentWidgetProps, 'threadId'> & { matchedId: string | null }) {
  const pending = useRef<{ callId: string; previousId: string | null } | null>(
    null,
  );
  useEffect(() => {
    // Persisted cards mount with a result. Only follow a creation seen in progress.
    if (isStreaming && result === undefined) {
      // The artifact query can finish before the tool acknowledgement.
      if (pending.current?.callId !== content.id) {
        pending.current = { callId: content.id, previousId: matchedId };
      }
      return;
    }
    if (result === undefined || !creationSucceeded(result)) {
      pending.current = null;
      return;
    }
    const call = pending.current;
    if (
      !matchedId ||
      call?.callId !== content.id ||
      matchedId === call.previousId
    )
      return;
    pending.current = null;
    onOpenArtifact?.(matchedId);
  }, [content.id, isStreaming, matchedId, result, onOpenArtifact]);
}
