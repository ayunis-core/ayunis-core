import { useTranslation } from 'react-i18next';
import { NotebookPen, Inbox, Megaphone, type LucideIcon } from 'lucide-react';
import { Badge } from '@ayunis/ui/components/badge';
import type {
  FeatureTogglesResponseDto,
  GetThreadResponseDto,
} from '@/shared/api/schemas';
import type {
  ChatEvents,
  ChatNavigationTarget,
} from '@/shared/config/chat-config';
import { ChatLink } from '@/shared/ui/chat-link';
import { useChatFeature } from '@/widgets/chat-header/api/use-chat-feature';

type Origin = GetThreadResponseDto['origin'];

interface OriginLink {
  /** The feature toggle the target needs; null when it is always available. */
  readonly feature:
    | keyof Pick<
        FeatureTogglesResponseDto,
        'releaseNotesEnabled' | 'recordingsEnabled'
      >
    | null;
  readonly to: ChatNavigationTarget;
  readonly testId: string;
  readonly icon: LucideIcon;
  readonly label: string;
}

function originLink(origin?: Origin): OriginLink | null {
  switch (origin?.kind) {
    case 'release_note':
      return origin.releaseNoteId
        ? {
            feature: 'releaseNotesEnabled',
            to: { kind: 'releaseNote', releaseNoteId: origin.releaseNoteId },
            testId: 'chat-source-release-note',
            icon: Megaphone,
            label: 'chat.fromReleaseNote',
          }
        : null;
    case 'recording':
      return origin.recordingId
        ? {
            feature: 'recordingsEnabled',
            to: { kind: 'recording', recordingId: origin.recordingId },
            testId: 'chat-source-recording',
            icon: NotebookPen,
            label: 'chat.fromRecording',
          }
        : null;
    case 'notification':
      return origin.notificationId
        ? {
            feature: null,
            to: { kind: 'notification', notificationId: origin.notificationId },
            testId: 'chat-source-notification',
            icon: Inbox,
            label: 'chat.fromNotification',
          }
        : null;
    case 'onboarding':
    case 'chat':
    case 'routine':
    case 'feature_guide':
    case undefined:
      return null;
  }
}

/** Leads back to the notification, product update or recording a chat was started about. */
export function OriginBadge({
  origin,
  events,
}: Readonly<{ origin?: Origin; events: ChatEvents }>) {
  const { t } = useTranslation('chat');
  const enabled = {
    releaseNotesEnabled: useChatFeature('releaseNotesEnabled'),
    recordingsEnabled: useChatFeature('recordingsEnabled'),
  };
  const link = originLink(origin);
  if (!events.onNavigate || !link) return null;
  if (link.feature && !enabled[link.feature]) return null;
  const Icon = link.icon;
  return (
    <Badge variant="outline" asChild>
      <ChatLink to={link.to} events={events} data-testid={link.testId}>
        <Icon className="h-3 w-3" />
        {t(link.label)}
      </ChatLink>
    </Badge>
  );
}
