import type { Meta, StoryObj } from '@storybook/react-vite';
import { ProcessingGlow } from './ProcessingGlow';
const meta = {
  title: 'Blocks/ProcessingGlow',
  component: ProcessingGlow,
  args: { isActive: true },
} satisfies Meta<typeof ProcessingGlow>;
export default meta;
type Story = StoryObj<typeof meta>;
export const Active: Story = {};
export const Inactive: Story = { args: { isActive: false } };
