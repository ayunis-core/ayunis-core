import type { Meta, StoryObj } from '@storybook/react-vite';
import { PlusIcon } from 'lucide-react';

import { Button } from './button';

const meta = {
  title: 'Components/Button',
  component: Button,
  args: { children: 'Button' },
} satisfies Meta<typeof Button>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const Variants: Story = {
  render: () => (
    <div className="flex flex-wrap gap-3">
      {(
        [
          'default',
          'secondary',
          'outline',
          'ghost',
          'link',
          'destructive',
          'destructive-ghost',
          'fab',
        ] as const
      ).map((variant) => (
        <Button key={variant} variant={variant}>
          {variant}
        </Button>
      ))}
      <Button size="icon" aria-label="Add">
        <PlusIcon />
      </Button>
    </div>
  ),
};

/** Navigation entries mark the open page with `aria-current="page"`. */
export const CurrentPage: Story = {
  render: () => (
    <div className="flex gap-3">
      <Button variant="ghost" size="icon" aria-label="Inbox">
        <PlusIcon />
      </Button>
      <Button
        variant="ghost"
        size="icon"
        aria-label="Inbox"
        aria-current="page"
      >
        <PlusIcon />
      </Button>
      <Button variant="fab" size="icon" aria-label="New">
        <PlusIcon />
      </Button>
      <Button variant="fab" size="icon" aria-label="New" aria-current="page">
        <PlusIcon />
      </Button>
    </div>
  ),
};
