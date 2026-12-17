import { Link } from '@tanstack/react-router';
import { useTranslation } from 'react-i18next';
import {
  Item,
  ItemContent,
  ItemDescription,
  ItemGroup,
  ItemTitle,
} from '@ayunis/ui/components/item';
import { Progress } from '@ayunis/ui/components/progress';
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from '@ayunis/ui/components/tooltip';
import { Badge } from '@ayunis/ui/components/badge';
import { Button } from '@ayunis/ui/components/button';
import {
  type Chatbot,
  statusOf,
} from '@/pages/admin-settings/chatbots-settings/model/chatbots';

interface ChatbotsListProps {
  chatbots: Chatbot[];
}

export function ChatbotsList({ chatbots }: Readonly<ChatbotsListProps>) {
  return (
    <ItemGroup className="gap-3" data-testid="chatbots-list">
      {chatbots.map((chatbot) => (
        <ChatbotRow key={chatbot.id} chatbot={chatbot} />
      ))}
    </ItemGroup>
  );
}

function ChatbotRow({ chatbot }: Readonly<{ chatbot: Chatbot }>) {
  const { t } = useTranslation('admin-settings-chatbots');
  const { name, active, website } = chatbot;
  const status = statusOf(chatbot);
  return (
    <Item variant="outline" role="listitem" className="@container relative">
      <ItemContent className="min-w-0">
        <ItemTitle className="max-w-full flex-wrap">
          <Link
            to="/admin-settings/chatbots"
            search={(previous) => ({
              ...previous,
              tab: undefined,
              bot: chatbot.id,
            })}
            className="min-w-0 wrap-anywhere after:absolute after:inset-0"
            data-testid="chatbots-open"
          >
            {name}
          </Link>
          <Badge variant={status === 'active' ? 'default' : 'secondary'}>
            {t(status)}
          </Badge>
        </ItemTitle>
        {website && (
          <ItemDescription className="wrap-anywhere">
            {website.replace(/^https:\/\//, '')}
          </ItemDescription>
        )}
      </ItemContent>
      {active ? (
        <MonthlyUsage used={chatbot.used} limit={Number(chatbot.credits)} />
      ) : (
        <Button className="relative" variant="outline" size="sm" asChild>
          <Link
            to="/admin-settings/chatbots"
            search={(previous) => ({
              ...previous,
              tab: undefined,
              bot: chatbot.id,
            })}
            data-testid="chatbots-edit"
          >
            {t('edit')}
          </Link>
        </Button>
      )}
    </Item>
  );
}

function MonthlyUsage({
  used,
  limit,
}: Readonly<{ used: number; limit: number }>) {
  const { t, i18n } = useTranslation('admin-settings-chatbots');
  const month = new Date().toLocaleDateString(i18n.language, { month: 'long' });
  const credits = t('credits', {
    used: used.toLocaleString(i18n.language),
    limit: limit.toLocaleString(i18n.language),
  });
  const usage = t('usage', { month });
  const percentage = Math.min(100, (used / limit) * 100);
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <div tabIndex={0} className="relative grid w-full gap-1.5 @lg:w-44">
          <span className="text-xs text-muted-foreground tabular-nums">
            {credits}
          </span>
          <Progress
            value={percentage}
            aria-valuenow={percentage}
            aria-label={usage}
            aria-valuetext={credits}
          />
        </div>
      </TooltipTrigger>
      <TooltipContent>{usage}</TooltipContent>
    </Tooltip>
  );
}
