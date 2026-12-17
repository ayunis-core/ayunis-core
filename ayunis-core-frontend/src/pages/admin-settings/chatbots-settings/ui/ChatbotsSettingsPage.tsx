import { useState } from 'react';
import { useNavigate } from '@tanstack/react-router';
import { useTranslation } from 'react-i18next';
import {
  BookOpen,
  Globe,
  MessageSquareMore,
  Plus,
  Settings2,
} from 'lucide-react';
import { Button } from '@ayunis/ui/components/button';
import SettingsLayout from '@/pages/admin-settings/admin-settings-layout';
import { EmptyState } from '@/widgets/empty-state';
import {
  exampleChatbots,
  type Chatbot,
  type BotSettings,
} from '@/pages/admin-settings/chatbots-settings/model/chatbots';
import {
  createdDrafts,
  isComplete,
} from '@/pages/admin-settings/chatbots-settings/model/created-drafts';
import { ChatbotDetail } from './ChatbotDetail';
import { ChatbotsList } from './ChatbotsList';

export default function ChatbotsSettingsPage({
  empty,
  botId,
}: Readonly<{ empty: boolean; botId?: string }>) {
  const navigate = useNavigate();
  const { t } = useTranslation('admin-settings-layout');
  const { t: botText } = useTranslation('admin-settings-chatbots');
  const [chatbots, setChatbots] = useState<Chatbot[]>(() => [
    ...createdDrafts().filter(isComplete),
    ...(empty ? [] : exampleChatbots),
  ]);
  const [pending, setPending] = useState(() =>
    createdDrafts().find((draft) => !isComplete(draft) && draft.id === botId),
  );
  const first = chatbots.length === 0;
  const selected =
    pending && pending.id === botId
      ? pending
      : chatbots.find((bot) => bot.id === botId);

  function updateChatbot(id: string, fields: BotSettings) {
    if (pending?.id === id) {
      setChatbots((current) => [{ ...pending, ...fields }, ...current]);
      setPending(undefined);
      return;
    }
    setChatbots((current) =>
      current.map((bot) => (bot.id === id ? { ...bot, ...fields } : bot)),
    );
  }
  if (selected) {
    return (
      <ChatbotDetail
        key={selected.id}
        chatbot={selected}
        empty={empty}
        onSave={(fields) => updateChatbot(selected.id, fields)}
      />
    );
  }
  const action = (
    <Button
      size="sm"
      onClick={() =>
        void navigate({ to: '/chat', search: { botSetup: 'new' } })
      }
      data-testid="chatbots-create"
    >
      <Plus />
      {botText('create')}
    </Button>
  );

  return (
    <SettingsLayout title={t('layout.chatbots')} action={!first && action}>
      {first ? (
        <FirstChatbot action={action} />
      ) : (
        <ChatbotsList chatbots={chatbots} />
      )}
    </SettingsLayout>
  );
}

function FirstChatbot({ action }: Readonly<{ action: React.ReactNode }>) {
  const { t } = useTranslation('admin-settings-chatbots');
  return (
    <EmptyState
      testId="chatbots-empty"
      icon={MessageSquareMore}
      title={t('empty.title')}
      description={t('empty.description')}
      steps={[
        {
          icon: Settings2,
          title: t('empty.setup'),
          description: t('empty.setupHint'),
        },
        {
          icon: BookOpen,
          title: t('empty.knowledge'),
          description: t('empty.knowledgeHint'),
        },
        {
          icon: Globe,
          title: t('empty.publish'),
          description: t('empty.publishHint'),
        },
      ]}
      action={action}
    />
  );
}
