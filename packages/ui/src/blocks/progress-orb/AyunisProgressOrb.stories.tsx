import type { Meta, StoryObj } from '@storybook/react-vite';
import { AyunisProgressOrb } from './AyunisProgressOrb';
const meta = {
  title: 'Blocks/AyunisProgressOrb',
  component: AyunisProgressOrb,
  args: { isActive: true },
} satisfies Meta<typeof AyunisProgressOrb>;
export default meta;
type Story = StoryObj<typeof meta>;
export const Active: Story = {};
export const Inactive: Story = { args: { isActive: false } };
