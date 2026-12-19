import type { ReactNode } from 'react';
import type { ToolUseMessageContent } from '@/pages/chat/model/openapi';
import { useTranslation } from 'react-i18next';
import { Check, Presentation } from 'lucide-react';
import { useCreatedArtifactId } from './useCreatedArtifactId';
import { DocumentWidgetCard } from './DocumentWidgetCard';

interface CreateDeckWidgetProps {
  readonly content: ToolUseMessageContent;
  readonly result?: string;
  readonly isStreaming?: boolean;
  readonly threadId: string;
  readonly onOpenArtifact?: (artifactId: string) => void;
}

export default function CreateDeckWidget({
  content,
  result,
  isStreaming = false,
  threadId,
  onOpenArtifact,
}: CreateDeckWidgetProps) {
  const { t } = useTranslation('chat');
  // params may be undefined mid-stream even though the type says otherwise
  const title = (content.params as { title?: string } | undefined)?.title;
  const artifactId = useCreatedArtifactId({
    threadId,
    title,
    type: 'deck',
    result,
  });

  let statusLabel: ReactNode = t(
    isStreaming
      ? 'chat.tools.create_deck.generating'
      : 'chat.tools.create_deck.title',
  );
  if (artifactId) {
    statusLabel = (
      <span className="flex items-center gap-1">
        <Check className="size-3" />
        {t('chat.tools.create_deck.created')}
      </span>
    );
  }

  return (
    <DocumentWidgetCard
      contentKey={content.name}
      contentId={content.id}
      isStreaming={isStreaming}
      title={title ? title : t('chat.tools.create_deck.title')}
      statusLabel={statusLabel}
      buttonLabel={t('chat.tools.create_deck.openInEditor')}
      artifactId={artifactId}
      onOpen={() => {
        if (artifactId) onOpenArtifact?.(artifactId);
      }}
      icon={Presentation}
    />
  );
}
