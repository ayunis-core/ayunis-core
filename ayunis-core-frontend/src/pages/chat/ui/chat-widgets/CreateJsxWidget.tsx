import type { ReactNode } from 'react';
import type { ToolUseMessageContent } from '@/pages/chat/model/openapi';
import { useTranslation } from 'react-i18next';
import { Check, LayoutDashboard } from 'lucide-react';
import { useCreatedArtifactId } from './useCreatedArtifactId';
import { DocumentWidgetCard } from './DocumentWidgetCard';

interface CreateJsxWidgetProps {
  readonly content: ToolUseMessageContent;
  readonly result?: string;
  readonly isStreaming?: boolean;
  readonly threadId: string;
  readonly onOpenArtifact?: (artifactId: string) => void;
}

export default function CreateJsxWidget({
  content,
  result,
  isStreaming = false,
  threadId,
  onOpenArtifact,
}: CreateJsxWidgetProps) {
  const { t } = useTranslation('chat');
  // params may be undefined mid-stream even though the type says otherwise
  const title = (content.params as { title?: string } | undefined)?.title;
  const artifactId = useCreatedArtifactId({
    threadId,
    title,
    type: 'jsx',
    result,
  });

  let statusLabel: ReactNode = t(
    isStreaming
      ? 'chat.tools.create_jsx.generating'
      : 'chat.tools.create_jsx.title',
  );
  if (artifactId) {
    statusLabel = (
      <span className="flex items-center gap-1">
        <Check className="size-3" />
        {t('chat.tools.create_jsx.created')}
      </span>
    );
  }

  return (
    <DocumentWidgetCard
      contentKey={content.name}
      contentId={content.id}
      isStreaming={isStreaming}
      title={title ? title : t('chat.tools.create_jsx.title')}
      statusLabel={statusLabel}
      buttonLabel={t('chat.tools.create_jsx.openInEditor')}
      artifactId={artifactId}
      onOpen={() => {
        if (artifactId) onOpenArtifact?.(artifactId);
      }}
      icon={LayoutDashboard}
    />
  );
}
