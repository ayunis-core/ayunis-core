import type { ComponentProps } from 'react';
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { NewChatSetupModel } from '@/pages/new-chat/model/new-chat-onboarding';
import { OnboardingCurtain } from './OnboardingCurtain';

vi.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}));
vi.mock('@ayunis/chat/new-chat', () => ({ NewChatBackdrop: () => null }));

function setupModel(
  id: string,
  { enabled = false, locked = false } = {},
): NewChatSetupModel {
  return { id, name: id, provider: 'mistral', enabled, locked };
}

type CurtainProps = ComponentProps<typeof OnboardingCurtain>;

function renderCurtain(props: Partial<CurtainProps> = {}) {
  const onStart = vi.fn();
  const onDone = vi.fn();
  render(
    <OnboardingCurtain
      start="greeting"
      canChat
      onStart={onStart}
      onDone={onDone}
      {...props}
    />,
  );
  return { onStart, onDone };
}

/** Past the greeting's entrance, which moves on by itself. */
async function passGreeting() {
  await act(() => vi.advanceTimersByTimeAsync(5000));
}

function phase() {
  return screen.getByTestId('onboarding-curtain').getAttribute('data-phase');
}

beforeEach(() => vi.useFakeTimers({ shouldAdvanceTime: true }));
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe('the welcome', () => {
  it('starts the welcome chat once the user moves on from the video, and marks the video seen', async () => {
    const onSeen = vi.fn();
    const { onStart } = renderCurtain({
      welcome: {
        userName: 'Anna Berger',
        orgName: 'Stadt Musterstadt',
        video: { src: '/welcome.mp4', onSeen },
      },
    });
    await passGreeting();

    fireEvent.click(screen.getByTestId('onboarding-curtain-start'));
    expect(onSeen).toHaveBeenCalledOnce();
    expect(onStart).not.toHaveBeenCalled();
    fireEvent.click(screen.getByTestId('onboarding-curtain-chapter'));

    expect(onStart).toHaveBeenCalledOnce();
  });

  it("saves the admin's models and memory answer before the video, then starts the welcome chat", async () => {
    const saveModels = vi.fn().mockResolvedValue(undefined);
    const complete = vi.fn().mockResolvedValue(undefined);
    const { onStart } = renderCurtain({
      welcome: {
        userName: 'Anna Berger',
        orgName: null,
        video: { src: '/welcome.mp4', onSeen: vi.fn() },
        orgSetup: {
          models: [
            setupModel('sonnet', { enabled: true, locked: true }),
            setupModel('mistral', { enabled: true }),
            setupModel('gpt'),
          ],
          saveModels,
          complete,
        },
      },
    });
    await passGreeting();

    fireEvent.click(screen.getByTestId('onboarding-setup-model-mistral'));
    fireEvent.click(screen.getByTestId('onboarding-setup-model-gpt'));
    fireEvent.click(screen.getByTestId('onboarding-setup-models-save'));
    expect(saveModels).toHaveBeenCalledWith(['sonnet', 'gpt']);
    fireEvent.click(await screen.findByTestId('onboarding-setup-memory-on'));
    expect(complete).toHaveBeenCalledWith(true);
    fireEvent.click(await screen.findByTestId('onboarding-curtain-start'));
    fireEvent.click(screen.getByTestId('onboarding-curtain-chapter'));

    expect(onStart).toHaveBeenCalledOnce();
  });

  it('waits on the model step while the models are still loading instead of skipping the setup', async () => {
    renderCurtain({
      welcome: {
        userName: 'Anna Berger',
        orgName: null,
        orgSetup: { models: null, saveModels: vi.fn(), complete: vi.fn() },
      },
    });
    await passGreeting();

    expect(phase()).toBe('models');
    expect(
      screen
        .getByTestId('onboarding-setup-models-save')
        .hasAttribute('disabled'),
    ).toBe(true);
  });

  it('stays on the model step when saving fails, so the admin can retry', async () => {
    renderCurtain({
      welcome: {
        userName: 'Anna Berger',
        orgName: null,
        orgSetup: {
          models: [setupModel('sonnet', { enabled: true })],
          saveModels: vi.fn().mockRejectedValue(new Error('offline')),
          complete: vi.fn(),
        },
      },
    });
    await passGreeting();

    fireEvent.click(screen.getByTestId('onboarding-setup-models-save'));

    await waitFor(() =>
      expect(
        screen
          .getByTestId('onboarding-setup-models-save')
          .hasAttribute('disabled'),
      ).toBe(false),
    );
    expect(screen.queryByTestId('onboarding-setup-memory-on')).toBeNull();
  });

  it('ends without a chat when the setup leaves no model to chat on', async () => {
    const { onStart, onDone } = renderCurtain({
      canChat: false,
      welcome: {
        userName: 'Anna Berger',
        orgName: null,
        orgSetup: {
          models: [setupModel('sonnet', { enabled: true })],
          saveModels: vi.fn().mockResolvedValue(undefined),
          complete: vi.fn().mockResolvedValue(undefined),
        },
      },
    });
    await passGreeting();

    fireEvent.click(screen.getByTestId('onboarding-setup-models-save'));
    fireEvent.click(await screen.findByTestId('onboarding-setup-memory-off'));
    await waitFor(() => expect(phase()).toBe('leaving'));
    await act(() => vi.advanceTimersByTimeAsync(1000));

    expect(onDone).toHaveBeenCalledOnce();
    expect(onStart).not.toHaveBeenCalled();
  });

  it('ends without a chat when the user skips it', async () => {
    const { onStart, onDone } = renderCurtain({
      welcome: { userName: 'Anna Berger', orgName: null },
    });

    fireEvent.click(screen.getByTestId('onboarding-curtain-skip'));
    await act(() => vi.advanceTimersByTimeAsync(1000));

    expect(onDone).toHaveBeenCalledOnce();
    expect(onStart).not.toHaveBeenCalled();
  });
});
