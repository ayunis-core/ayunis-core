import { useTranslation } from 'react-i18next';
import { Button } from '@ayunis/ui/components/button';
import {
  Item,
  ItemContent,
  ItemDescription,
  ItemGroup,
  ItemTitle,
} from '@ayunis/ui/components/item';
import type { ChatSession } from '@/pages/admin-settings/chatbots-settings/model/useChatSessions';

export function ChatSessionList({
  sessions,
  onOpen,
  onBack,
}: Readonly<{
  sessions: ChatSession[];
  onOpen: (id: string) => void;
  onBack: () => void;
}>) {
  const { t, i18n } = useTranslation('admin-settings-chatbots');
  return (
    <div className="space-y-3 p-4" data-testid="bot-sessions">
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-sm font-medium">{t('test.history')}</h3>
        <Button type="button" variant="ghost" size="sm" onClick={onBack}>
          {t('test.back')}
        </Button>
      </div>
      {!sessions.length && (
        <p className="text-sm text-muted-foreground">{t('test.noHistory')}</p>
      )}
      <ItemGroup className="gap-2">
        {sessions.map(({ id, startedAt, turns }) => (
          <Item key={id} variant="outline" size="sm" asChild>
            <button
              type="button"
              className="w-full text-left"
              onClick={() => onOpen(id)}
            >
              <ItemContent>
                <ItemTitle className="line-clamp-1">
                  {turns[0].question}
                </ItemTitle>
                <ItemDescription>
                  {new Date(startedAt).toLocaleString(i18n.language, {
                    dateStyle: 'medium',
                    timeStyle: 'short',
                  })}
                </ItemDescription>
              </ItemContent>
            </button>
          </Item>
        ))}
      </ItemGroup>
    </div>
  );
}
