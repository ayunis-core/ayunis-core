import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import {
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest';
import type { RecordingTemplateResponseDto } from '@/shared/api/schemas';
import type { OwnerOption } from '@/features/resource-ownership';
import { RecordingCreateDialog } from './RecordingCreateDialog';

const { request } = vi.hoisted(() => ({ request: vi.fn() }));

vi.mock('@/shared/api/request', async () => {
  const { requestDouble } = await import('@/shared/api/request-double');
  return { apiRequest: requestDouble(request) };
});
vi.mock('@tanstack/react-router', () => ({ useNavigate: () => vi.fn() }));
vi.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}));

const builtIn: RecordingTemplateResponseDto = {
  id: '00000000-0000-0000-0000-000000000000',
  ownerType: 'builtIn',
  name: 'Standard minutes',
  instructions: 'Sections.',
};
const orgMinutes: RecordingTemplateResponseDto = {
  id: 'org-minutes',
  ownerType: 'org',
  name: 'Beschlussprotokoll',
  instructions: 'Nur Beschlüsse.',
};
const councilMinutes: RecordingTemplateResponseDto = {
  id: 'council-minutes',
  ownerType: 'team',
  teamId: 'council',
  name: 'Ratsprotokoll',
  instructions: 'Nach Tagesordnung.',
};
const effectiveByOwner: Record<string, RecordingTemplateResponseDto> = {
  personal: builtIn,
  org: orgMinutes,
  team: councilMinutes,
};
const ownerOptions: OwnerOption[] = [
  { key: 'personal', selection: { ownerType: 'personal' }, label: 'Personal' },
  { key: 'org', selection: { ownerType: 'org' }, label: 'Organisation' },
  {
    key: 'team:council',
    selection: { ownerType: 'team', teamId: 'council' },
    label: 'Gemeinderat',
  },
];

beforeAll(() => {
  // Radix Select relies on pointer capture and scrolling, which jsdom lacks.
  Element.prototype.hasPointerCapture = () => false;
  Element.prototype.releasePointerCapture = () => undefined;
  Element.prototype.scrollIntoView = () => undefined;
});

beforeEach(() => {
  request.mockImplementation(
    async ({
      url,
      params,
    }: {
      url: string;
      params?: { ownerType: string };
    }) => {
      if (url === '/recording-templates') {
        return { data: [builtIn, orgMinutes, councilMinutes] };
      }
      if (url === '/recording-template-defaults/effective') {
        return effectiveByOwner[params?.ownerType ?? ''];
      }
      return [];
    },
  );
});

afterEach(() => {
  cleanup();
  request.mockReset();
});

function openDialog() {
  const onCreate = vi.fn().mockResolvedValue(undefined);
  render(
    <QueryClientProvider
      client={
        new QueryClient({ defaultOptions: { queries: { retry: false } } })
      }
    >
      <RecordingCreateDialog
        onCreate={onCreate}
        ownerOptions={ownerOptions}
        buttonTestId="open-create"
      />
    </QueryClientProvider>,
  );
  fireEvent.click(screen.getByTestId('open-create'));
  return { onCreate };
}

function pickFile(file: File) {
  fireEvent.change(screen.getByTestId('recording-create-audio'), {
    target: { files: [file] },
  });
}

async function chooseOwner(key: string) {
  fireEvent.keyDown(screen.getByTestId('recording-create-owner'), {
    key: 'Enter',
  });
  fireEvent.click(
    await screen.findByTestId(`recording-create-owner-option-${key}`),
  );
}

async function chooseTemplate(templateId: string) {
  fireEvent.keyDown(screen.getByTestId('recording-template-select'), {
    key: 'Enter',
  });
  const options = await screen.findAllByTestId(
    'recording-template-select-option',
  );
  const option = options.find(
    (element) => element.dataset.templateId === templateId,
  );
  if (!option) throw new Error(`No option for ${templateId}`);
  fireEvent.click(option);
}

async function preselected(templateId: string) {
  await waitFor(() =>
    expect(
      screen.getByTestId('recording-template-select').dataset.templateId,
    ).toBe(templateId),
  );
}

async function effectiveDefaultLoaded(ownerType: string) {
  await waitFor(() =>
    expect(request).toHaveBeenCalledWith(
      expect.objectContaining({ params: { ownerType } }),
    ),
  );
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 0));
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
    await preselected(builtIn.id);

    await submit();

    expect(onCreate).not.toHaveBeenCalled();
    screen.getByTestId('recording-create-audio-error');
  });

  it('flags a picked file that is not audio and creates nothing with it', async () => {
    const { onCreate } = openDialog();
    await preselected(builtIn.id);

    await act(async () =>
      pickFile(new File(['%PDF'], 'agenda.pdf', { type: 'application/pdf' })),
    );
    screen.getByTestId('recording-create-audio-error');
    await submit();

    expect(onCreate).not.toHaveBeenCalled();
  });

  it("leaves out a blank name so the recording gets a generated one, and sends the personal owner's default template", async () => {
    const { onCreate } = openDialog();
    await preselected(builtIn.id);

    fireEvent.change(screen.getByTestId('entity-form-name'), {
      target: { value: '   ' },
    });
    await act(async () => pickFile(audio));
    await submit();

    expect(onCreate).toHaveBeenCalledWith({
      name: undefined,
      file: audio,
      owner: { ownerType: 'personal' },
      templateId: builtIn.id,
    });
  });

  it("follows the chosen owner's default template while the user has not picked one", async () => {
    const { onCreate } = openDialog();
    await preselected(builtIn.id);

    await chooseOwner('team:council');
    await preselected(councilMinutes.id);
    await chooseOwner('org');
    await preselected(orgMinutes.id);
    await act(async () => pickFile(audio));
    await submit();

    expect(onCreate).toHaveBeenCalledWith(
      expect.objectContaining({
        owner: { ownerType: 'org' },
        templateId: orgMinutes.id,
      }),
    );
  });

  it('keeps the template the user picked when the owner changes afterwards', async () => {
    const { onCreate } = openDialog();
    await preselected(builtIn.id);

    await chooseTemplate(councilMinutes.id);
    await chooseOwner('org');
    await effectiveDefaultLoaded('org');
    await preselected(councilMinutes.id);
    await act(async () => pickFile(audio));
    await submit();

    expect(onCreate).toHaveBeenCalledWith(
      expect.objectContaining({
        owner: { ownerType: 'org' },
        templateId: councilMinutes.id,
      }),
    );
  });
});
