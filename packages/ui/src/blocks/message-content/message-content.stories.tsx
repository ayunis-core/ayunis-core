import type { Meta, StoryObj } from '@storybook/react-vite';
import { CodeBlock } from '@ayunis/ui/blocks/code-block';
import { MessageContent } from './index';
const meta = {
  title: 'Blocks/MessageContent',
  component: MessageContent,
  args: {
    children: '# A message\n\nContent with **formatting** and `inline code`.',
    imagePlaceholder: '[Image]',
    masks: new Map(),
    codeBlock: (props) => <CodeBlock {...props} copyLabel="Copy" />,
    renderers: {
      PiiToken: ({ token }) => <span>{token}</span>,
      Speaker: ({ number }) => <span>Speaker {number}</span>,
      SourceCitation: ({ citation }) => <button>{citation.label}</button>,
      UrlReference: ({ href, children }) => <a href={href}>{children}</a>,
    },
  },
} satisfies Meta<typeof MessageContent>;
export default meta;
type Story = StoryObj<typeof meta>;
export const Default: Story = {};
export const Streaming: Story = {
  args: { children: '```typescript\nconst answer = 42;', isStreaming: true },
};
