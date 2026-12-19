import { Check, LayoutDashboard } from 'lucide-react';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import type { ToolUseMessageContent } from '@/pages/chat/model/openapi';
import { DocumentWidgetCard } from './DocumentWidgetCard';
import { parseReadArtifactResult } from './read-artifact-result';

interface ReadJsxWidgetProps {
  readonly content: ToolUseMessageContent;
  readonly result?: string;
  readonly isStreaming?: boolean;
  readonly onOpenArtifact?: (artifactId: string) => void;
}

export default function ReadJsxWidget({
  content,
  result,
  isStreaming = false,
  onOpenArtifact,
}: Readonly<ReadJsxWidgetProps>) {
  const { t } = useTranslation('chat');
  const readResult = parseReadArtifactResult(result);
  const artifactId = readResult?.artifactId ?? null;
  let statusLabel: ReactNode = t('chat.tools.read_jsx.unavailable');
  if (isStreaming) {
    statusLabel = t('chat.tools.read_jsx.reading');
  }
  if (readResult) {
    statusLabel = (
      <span className="flex items-center gap-1">
        <Check className="size-3" />
        {t('chat.tools.read_jsx.available')}
      </span>
    );
  }

  return (
    <DocumentWidgetCard
      contentKey={content.name}
      contentId={content.id}
      isStreaming={isStreaming}
      title={readResult?.title ?? t('chat.tools.read_jsx.title')}
      statusLabel={statusLabel}
      buttonLabel={t('chat.tools.read_jsx.openInEditor')}
      artifactId={artifactId}
      onOpen={() => artifactId && onOpenArtifact?.(artifactId)}
      icon={LayoutDashboard}
    />
  );
}
