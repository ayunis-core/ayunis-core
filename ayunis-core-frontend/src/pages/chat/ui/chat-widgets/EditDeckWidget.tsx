import type { ReactNode } from 'react';
import type { TFunction } from 'i18next';
import type { ToolUseMessageContent } from '@/pages/chat/model/openapi';
import { useTranslation } from 'react-i18next';
import { Check, Presentation } from 'lucide-react';
import { DocumentWidgetCard } from './DocumentWidgetCard';
import { useUpdateArtifactWidget } from './useUpdateArtifactWidget';

// eslint-disable-next-line sonarjs/function-return-type -- intentional: returns JSX or string, both valid ReactNode
function getStatusLabel(
  artifactId: string,
  isStreaming: boolean,
  t: TFunction<'chat'>,
): ReactNode {
  if (!isStreaming && artifactId) {
    return (
      <span className="flex items-center gap-1">
        <Check className="size-3" />
        {t('chat.tools.edit_deck.updated')}
      </span>
    );
  }
  if (isStreaming) {
    return t('chat.tools.edit_deck.generating');
  }
  return t('chat.tools.edit_deck.title');
}

interface EditDeckWidgetProps {
  readonly content: ToolUseMessageContent;
  readonly isStreaming?: boolean;
  readonly onOpenArtifact?: (artifactId: string) => void;
}

export default function EditDeckWidget({
  content,
  isStreaming = false,
  onOpenArtifact,
}: EditDeckWidgetProps) {
  const { t } = useTranslation('chat');
  const { artifactId, handleOpen } = useUpdateArtifactWidget(
    content,
    onOpenArtifact,
  );

  return (
    <DocumentWidgetCard
      contentKey={content.name}
      contentId={content.id}
      isStreaming={isStreaming}
      title={t('chat.tools.edit_deck.title')}
      statusLabel={getStatusLabel(artifactId, isStreaming, t)}
      buttonLabel={t('chat.tools.edit_deck.openInEditor')}
      artifactId={artifactId || null}
      onOpen={handleOpen}
      icon={Presentation}
    />
  );
}
