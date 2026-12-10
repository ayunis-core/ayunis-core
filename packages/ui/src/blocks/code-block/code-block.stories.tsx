import type { Meta, StoryObj } from '@storybook/react-vite';
import { CodeBlock } from './code-block';

const meta = {
  title: 'Blocks/Code block',
  component: CodeBlock,
  args: {
    copyLabel: 'Copy code',
    language: 'typescript',
    children: 'const total = 120;\nreturn total;',
  },
} satisfies Meta<typeof CodeBlock>;

export default meta;
type Story = StoryObj<typeof meta>;
export const Default: Story = {};
export const Streaming: Story = { args: { highlight: false } };
export const Inline: Story = { args: { inline: true, children: 'total' } };
