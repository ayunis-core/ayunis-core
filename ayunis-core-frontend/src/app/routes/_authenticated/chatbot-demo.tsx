import { createFileRoute } from '@tanstack/react-router';
import { ChatbotDemoPage } from '@/pages/admin-settings/chatbots-settings';

export const Route = createFileRoute('/_authenticated/chatbot-demo')({
  component: ChatbotDemoPage,
});
