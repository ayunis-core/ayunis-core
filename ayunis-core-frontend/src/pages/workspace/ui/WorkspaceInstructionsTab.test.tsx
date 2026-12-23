import type { ReactNode } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';
import type * as Endpoints from '@ayunis/api-client/endpoints';
import { AxiosError, type AxiosResponse } from 'axios';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { WORKSPACE_INSTRUCTION_MAX_LENGTH } from '@/pages/workspace/model/workspaceInstructionFormSchema';
import { WorkspaceInstructionsTab } from './WorkspaceInstructionsTab';

const mocks = vi.hoisted(() => ({
  context: undefined as { instruction: string | null } | undefined,
  isLoading: true,
  error: null as Error | null,
  request: vi.fn(),
  showError: vi.fn(),
  showSuccess: vi.fn(),
}));

vi.mock('@ayunis/api-client/endpoints', async (importOriginal) => ({
  ...(await importOriginal<typeof Endpoints>()),
  useWorkspaceContextControllerFindContext: () => ({
    data: mocks.context,
    isLoading: mocks.isLoading,
    error: mocks.error,
  }),
}));
vi.mock('@ayunis/api-client/request', () => ({
  customAxiosInstance: mocks.request,
}));
vi.mock('@/shared/lib/toast', () => ({
  showError: mocks.showError,
  showSuccess: mocks.showSuccess,
}));
vi.mock('@tanstack/react-router', () => ({
  useRouter: () => ({ invalidate: () => Promise.resolve() }),
}));
vi.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string) => `t:${key}` }),
}));

const TOO_LONG = 't:context.instructions.validation.instruction.maxLength';

function validationError() {
  return new AxiosError('Request failed', 'ERR_BAD_REQUEST', undefined, null, {
    status: 400,
    data: {
      code: 'VALIDATION_ERROR',
      message: 'Validation failed',
      errors: [{ field: 'instruction', constraints: ['maxLength'] }],
    },
  } as AxiosResponse);
}

function renderTab() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  );
  return render(
    <WorkspaceInstructionsTab workspaceId="workspace-1" canManage />,
    { wrapper },
  );
}

function loaded(instruction: string | null = null) {
  mocks.isLoading = false;
  mocks.context = { instruction };
}

function type(value: string) {
  fireEvent.change(screen.getByTestId('workspace-instruction-input'), {
    target: { value },
  });
}

async function save() {
  const button = screen.getByTestId('workspace-instruction-save');
  await waitFor(() => expect(button).toHaveProperty('disabled', false));
  fireEvent.click(button);
}

describe('WorkspaceInstructionsTab', () => {
  const unhandledRejection = vi.fn();

  async function expectNoUnhandledRejection() {
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(unhandledRejection).not.toHaveBeenCalled();
  }

  beforeEach(() => {
    vi.resetAllMocks();
    mocks.context = undefined;
    mocks.isLoading = true;
    mocks.error = null;
    process.on('unhandledRejection', unhandledRejection);
  });
  afterEach(() => {
    cleanup();
    process.off('unhandledRejection', unhandledRejection);
  });

  it('keeps the tour target mounted while the context loads', () => {
    renderTab();

    expect(
      document.querySelector('[data-tour="workspace-instruction"]'),
    ).not.toBeNull();
    expect(screen.getByTestId('workspace-instruction-input')).toHaveProperty(
      'disabled',
      true,
    );
  });

  it('enables the textarea once the context is there', () => {
    loaded('Immer sachlich bleiben.');

    renderTab();

    const input = screen.getByTestId('workspace-instruction-input');
    expect(input).toHaveProperty('disabled', false);
    expect(input).toHaveProperty('value', 'Immer sachlich bleiben.');
  });

  it('shows the load error instead of the target when the request fails', () => {
    mocks.isLoading = false;
    mocks.error = new Error('nope');

    renderTab();

    expect(
      document.querySelector('[data-tour="workspace-instruction"]'),
    ).toBeNull();
    expect(screen.getByText('t:context.loadError.title')).toBeTruthy();
  });

  it('saves the trimmed instruction and is no longer dirty afterwards', async () => {
    loaded();
    mocks.request.mockResolvedValue({ instruction: 'Be concise.' });
    renderTab();

    type('  Be concise.  ');
    await save();

    await waitFor(() =>
      expect(mocks.showSuccess).toHaveBeenCalledWith(
        't:context.instructions.saveSuccess',
      ),
    );
    expect(mocks.request.mock.calls[0][0]).toMatchObject({
      url: '/workspaces/workspace-1/context/instruction',
      method: 'PATCH',
      data: { instruction: 'Be concise.' },
    });
    await waitFor(() =>
      expect(screen.getByTestId('workspace-instruction-save')).toHaveProperty(
        'disabled',
        true,
      ),
    );
  });

  it('clears the instruction when only whitespace is left', async () => {
    loaded('Be concise.');
    mocks.request.mockResolvedValue({ instruction: null });
    renderTab();

    type('   ');
    await save();

    await waitFor(() => expect(mocks.request).toHaveBeenCalledOnce());
    expect(mocks.request.mock.calls[0][0]).toMatchObject({
      data: { instruction: null },
    });
  });

  it('reports a rejected save without an unhandled rejection and keeps the text', async () => {
    loaded();
    mocks.request.mockRejectedValue(new Error('Network Error'));
    renderTab();

    type('Be concise.');
    await save();

    await waitFor(() =>
      expect(mocks.showError).toHaveBeenCalledWith(
        't:context.instructions.saveError',
      ),
    );
    await expectNoUnhandledRejection();
    expect(screen.getByTestId('workspace-instruction-input')).toHaveProperty(
      'value',
      'Be concise.',
    );
    expect(screen.getByTestId('workspace-instruction-save')).toHaveProperty(
      'disabled',
      false,
    );
  });

  it('shows the rejected constraint at the field when the server refuses the text', async () => {
    loaded();
    mocks.request.mockRejectedValue(validationError());
    renderTab();

    type('Be concise.');
    await save();

    expect(await screen.findByText(TOO_LONG)).toBeTruthy();
    expect(mocks.showError).not.toHaveBeenCalled();
    await expectNoUnhandledRejection();
  });

  it('refuses an instruction above the backend limit without sending it', async () => {
    loaded();
    renderTab();

    type('a'.repeat(WORKSPACE_INSTRUCTION_MAX_LENGTH + 1));

    expect(await screen.findByText(TOO_LONG)).toBeTruthy();
    await save();
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(mocks.request).not.toHaveBeenCalled();
  });

  it('sends an instruction exactly at the limit', async () => {
    loaded();
    mocks.request.mockResolvedValue({ instruction: 'a' });
    renderTab();

    type('a'.repeat(WORKSPACE_INSTRUCTION_MAX_LENGTH));
    await save();

    await waitFor(() => expect(mocks.request).toHaveBeenCalledOnce());
    expect(screen.queryByText(TOO_LONG)).toBeNull();
  });
});
