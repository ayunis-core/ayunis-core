import {
  act,
  cleanup,
  fireEvent,
  render,
  waitFor,
} from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { SkillPropertiesCard } from './ResourcePropertiesCards';
import type { SkillPropertiesData } from '@/widgets/resource-properties-card/model/types';

const ENVIRONMENT_ID = '4f1c2b9e-0000-4000-8000-000000000001';

vi.mock('@ayunis/api-client/endpoints', () => ({
  skillsControllerImproveText: vi.fn(),
  getAccessibleEnvironmentsControllerListQueryKey: () => [
    'accessible-environments',
  ],
  useAccessibleEnvironmentsControllerList: () => ({
    data: [{ id: ENVIRONMENT_ID, name: 'Ratsprotokolle' }],
    isLoading: false,
    error: null,
  }),
}));

vi.mock('@/features/feature-toggles', () => ({
  useIsFeatureEnabled: () => true,
}));

vi.mock('@/shared/lib/toast', () => ({
  showError: vi.fn(),
  showSuccess: vi.fn(),
}));

vi.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (key: string) => key,
    i18n: { resolvedLanguage: 'de' },
  }),
  initReactI18next: { type: '3rdParty', init: () => undefined },
  Trans: ({ children }: { children: React.ReactNode }) => <>{children}</>,
}));

vi.mock('@ayunis/ui/components/tooltip', () => ({
  Tooltip: ({ children }: { children: React.ReactNode }) => <>{children}</>,
  TooltipTrigger: ({ children }: { children: React.ReactNode }) => (
    <>{children}</>
  ),
  TooltipContent: ({ children }: { children: React.ReactNode }) => (
    <>{children}</>
  ),
}));

const stored: SkillPropertiesData = {
  name: 'Beschlusssuche',
  shortDescription: 'Wenn nach Beschlüssen gefragt wird',
  instructions: 'Durchsuche die Ratsprotokolle.',
  requiredEnvironmentId: ENVIRONMENT_ID,
};

function renderCard(onUpdate: (data: SkillPropertiesData) => Promise<unknown>) {
  const client = new QueryClient();
  const card = (skill: SkillPropertiesData) => (
    <QueryClientProvider client={client}>
      <SkillPropertiesCard skill={skill} onUpdate={onUpdate} />
    </QueryClientProvider>
  );
  const { rerender, getByTestId } = render(card(stored));
  return {
    reload: (skill: SkillPropertiesData) => rerender(card(skill)),
    save: () => fireEvent.click(getByTestId('skill-properties-save')),
  };
}

describe('skill properties card environment', () => {
  afterEach(cleanup);

  it('does not send back an environment an owner change removed meanwhile', async () => {
    const onUpdate = vi.fn().mockResolvedValue(undefined);
    const { reload, save } = renderCard(onUpdate);

    reload({ ...stored, requiredEnvironmentId: null });
    save();

    await waitFor(() => expect(onUpdate).toHaveBeenCalled());
    expect(onUpdate.mock.calls[0][0].requiredEnvironmentId).not.toBe(
      ENVIRONMENT_ID,
    );
  });

  it('does not send back an environment an owner change removed while a save was running', async () => {
    let finishSave: () => void = () => undefined;
    const onUpdate = vi
      .fn()
      .mockReturnValueOnce(
        new Promise<void>((resolve) => {
          finishSave = resolve;
        }),
      )
      .mockResolvedValue(undefined);
    const { reload, save } = renderCard(onUpdate);

    save();
    await waitFor(() => expect(onUpdate).toHaveBeenCalledTimes(1));
    reload({ ...stored, requiredEnvironmentId: null });
    await act(async () => finishSave());
    save();

    await waitFor(() => expect(onUpdate).toHaveBeenCalledTimes(2));
    expect(onUpdate.mock.calls[1][0].requiredEnvironmentId).not.toBe(
      ENVIRONMENT_ID,
    );
  });
});
