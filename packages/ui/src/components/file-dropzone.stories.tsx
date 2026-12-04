import * as React from 'react';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { FileAudioIcon } from 'lucide-react';

import { FileDropzone } from './file-dropzone';

const meta = {
  title: 'Components/FileDropzone',
  component: FileDropzone,
  args: {
    label: 'Drag an audio file here or click',
    description: 'MP3, M4A, WAV or WebM',
    icon: <FileAudioIcon />,
    accept: '.mp3,.m4a,.wav,.webm',
    replaceLabel: 'Replace',
    removeLabel: 'Remove file',
    onFileSelect: () => undefined,
  },
  decorators: [
    (Story) => (
      <div className="w-[28rem]">
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof FileDropzone>;

export default meta;
type Story = StoryObj<typeof meta>;

const selectedFile = new File(
  [new Uint8Array(2_457_600)],
  'council-meeting.m4a',
  {
    type: 'audio/mp4',
  },
);

export const Empty: Story = {};

export const Dragging: Story = {
  play: ({ canvasElement }) => {
    canvasElement
      .querySelector('[data-slot="file-dropzone"]')
      ?.dispatchEvent(new Event('dragenter', { bubbles: true }));
  },
};

export const WithFile: Story = {
  args: { file: selectedFile, onRemove: () => undefined },
};

export const WithLongFileName: Story = {
  args: {
    file: new File(
      [new Uint8Array(2_457_600)],
      'gemeinderatssitzung-2026-11-12-oeffentlicher-teil-aufzeichnung.m4a',
      { type: 'audio/mp4' },
    ),
    onRemove: () => undefined,
  },
};

export const Disabled: Story = { args: { disabled: true } };

export const Invalid: Story = { args: { 'aria-invalid': true } };

export const Interactive: Story = {
  render: function Render(args) {
    const [file, setFile] = React.useState<File | null>(null);
    return (
      <FileDropzone
        {...args}
        file={file}
        onFileSelect={setFile}
        onRemove={() => setFile(null)}
      />
    );
  },
};
