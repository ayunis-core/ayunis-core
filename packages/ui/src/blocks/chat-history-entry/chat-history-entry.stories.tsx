import type { Meta, StoryObj } from '@storybook/react-vite';
import { ChatHistoryEntry } from './chat-history-entry';
const meta = {
  title: 'Blocks/ChatHistoryEntry',
  component: ChatHistoryEntry,
  args: {
    chat: {
      id: 'conversation',
      title: 'A conversation',
      createdAt: '2026-01-01T10:00:00Z',
      isAnonymous: false,
      origin: { kind: 'chat' },
    },
    untitledLabel: 'Untitled',
    anonymousLabel: 'Anonymous',
    actions: null,
    renderTitle: (title, className) => (
      <a href="#conversation" className={className}>
        {title}
      </a>
    ),
  },
} satisfies Meta<typeof ChatHistoryEntry>;
export default meta;
type Story = StoryObj<typeof meta>;
export const Default: Story = {};
export const Anonymous: Story = {
  args: { chat: { ...meta.args.chat, isAnonymous: true } },
};
