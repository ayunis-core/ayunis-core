import type { Meta, StoryObj } from '@storybook/react-vite';
import { EditMessageButton } from './index';
const meta = {
  title: 'Blocks/EditMessageButton',
  component: EditMessageButton,
  args: {
    getText: () => 'An existing prompt',
    disabled: false,
    onSave: () => Promise.resolve(true),
    labels: {
      action: 'Edit',
      title: 'Edit message',
      description: 'Answers stay unchanged.',
      label: 'Message',
      submit: 'Save',
      cancel: 'Cancel',
    },
  },
} satisfies Meta<typeof EditMessageButton>;
export default meta;
type Story = StoryObj<typeof meta>;
export const Default: Story = {};
export const Disabled: Story = { args: { disabled: true } };
