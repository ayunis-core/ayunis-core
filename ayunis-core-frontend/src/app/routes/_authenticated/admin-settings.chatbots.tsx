import { createFileRoute } from '@tanstack/react-router';
import { z } from 'zod';
import { ChatbotsSettingsPage } from '@/pages/admin-settings/chatbots-settings';

export const Route = createFileRoute('/_authenticated/admin-settings/chatbots')(
  {
    validateSearch: z.object({
      empty: z.boolean().optional().catch(false),
      bot: z.string().optional().catch(undefined),
      tab: z.string().optional().catch(undefined),
    }),
    component: RouteComponent,
  },
);

function RouteComponent() {
  const { empty = false, bot } = Route.useSearch();
  return <ChatbotsSettingsPage key={String(empty)} empty={empty} botId={bot} />;
}
