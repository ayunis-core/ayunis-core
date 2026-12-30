import { Link } from '@tanstack/react-router';
import { useTranslation } from 'react-i18next';
import { Inbox, Megaphone, NotebookPen, type LucideIcon } from 'lucide-react';
import type { FeatureTogglesResponseDto } from '@ayunis/api-client/schemas';
import { Badge } from '@ayunis/ui/components/badge';
import { useFeatureToggles } from '@/features/feature-toggles';
import type { Thread } from '@/pages/chat/model/openapi';

interface OriginLink {
  /** The feature toggle the target needs; null when it is always available. */
  readonly feature:
    | keyof Pick<
        FeatureTogglesResponseDto,
        'releaseNotesEnabled' | 'recordingsEnabled'
      >
    | null;
  readonly href: string;
  readonly testId: string;
  readonly icon: LucideIcon;
  readonly label: string;
}

function originLink(origin: Thread['origin']): OriginLink | null {
  switch (origin.kind) {
    case 'release_note':
      return origin.releaseNoteId
        ? {
            feature: 'releaseNotesEnabled',
            href: `/news/${encodeURIComponent(origin.releaseNoteId)}`,
            testId: 'chat-source-release-note',
            icon: Megaphone,
            label: 'chat.fromReleaseNote',
          }
        : null;
    case 'recording':
      return origin.recordingId
        ? {
            feature: 'recordingsEnabled',
            href: `/recordings/${encodeURIComponent(origin.recordingId)}`,
            testId: 'chat-source-recording',
            icon: NotebookPen,
            label: 'chat.fromRecording',
          }
        : null;
    case 'notification':
      return origin.notificationId
        ? {
            feature: null,
            href: `/inbox/${encodeURIComponent(origin.notificationId)}`,
            testId: 'chat-source-notification',
            icon: Inbox,
            label: 'chat.fromNotification',
          }
        : null;
    case 'chat':
    case 'onboarding':
    case 'routine':
    case 'feature_guide':
      return null;
  }
}

/** Leads back to the notification, product update or recording a chat was started about. */
export function ChatOriginBadge({
  origin,
}: Readonly<{ origin: Thread['origin'] }>) {
  const { t } = useTranslation('chat');
  const { toggles } = useFeatureToggles();
  const link = originLink(origin);
  if (!link || (link.feature && toggles?.[link.feature] !== true)) return null;
  const Icon = link.icon;
  return (
    <Badge variant="outline" asChild>
      <Link to={link.href} data-testid={link.testId}>
        <Icon className="h-3 w-3" />
        {t(link.label)}
      </Link>
    </Badge>
  );
}
