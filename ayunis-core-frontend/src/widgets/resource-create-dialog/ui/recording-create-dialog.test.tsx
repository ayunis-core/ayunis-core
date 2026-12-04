import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { RecordingCreateDialog } from './RecordingCreateDialog';

vi.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}));

afterEach(cleanup);

function openDialog() {
  const onCreate = vi.fn().mockResolvedValue(undefined);
  render(
    <RecordingCreateDialog onCreate={onCreate} buttonTestId="open-create" />,
  );
  fireEvent.click(screen.getByTestId('open-create'));
  return { onCreate };
}

function pickFile(file: File) {
  fireEvent.change(screen.getByTestId('recording-create-audio'), {
    target: { files: [file] },
  });
}

async function submit() {
  await act(async () => {
    fireEvent.click(screen.getByTestId('create-entity-submit'));
  });
}

const audio = new File(['a'], 'gemeinderat.mp3', { type: 'audio/mpeg' });

describe('recording create dialog', () => {
  it('creates nothing without an audio file', async () => {
    const { onCreate } = openDialog();

    await submit();

    expect(onCreate).not.toHaveBeenCalled();
    screen.getByTestId('recording-create-audio-error');
  });

  it('flags a picked file that is not audio and creates nothing with it', async () => {
    const { onCreate } = openDialog();

    await act(async () =>
      pickFile(new File(['%PDF'], 'agenda.pdf', { type: 'application/pdf' })),
    );
    screen.getByTestId('recording-create-audio-error');
    await submit();

    expect(onCreate).not.toHaveBeenCalled();
  });

  it('leaves out a blank name so the recording gets a generated one', async () => {
    const { onCreate } = openDialog();

    fireEvent.change(screen.getByTestId('entity-form-name'), {
      target: { value: '   ' },
    });
    await act(async () => pickFile(audio));
    await submit();

    expect(onCreate).toHaveBeenCalledWith({
      name: undefined,
      file: audio,
      owner: undefined,
    });
  });
});
