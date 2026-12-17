import { useNavigate } from '@tanstack/react-router';
import type { Chatbot } from '@/pages/admin-settings/chatbots-settings/model/chatbots';
import { rememberDraft } from '@/pages/admin-settings/chatbots-settings/model/created-drafts';
import { SetupPage } from './SetupPage';

export default function BotSetupChat() {
  const navigate = useNavigate();
  function open(draft: Chatbot, preview = false) {
    rememberDraft(draft);
    void navigate({
      to: '/admin-settings/chatbots',
      search: { bot: draft.id, tab: preview ? 'design' : undefined },
    });
  }
  return (
    <SetupPage
      onCreate={open}
      onClose={() => void navigate({ to: '/admin-settings/chatbots' })}
    />
  );
}
