import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import type { ModelWithConfigResponseDto } from '@ayunis/api-client';
import ModelTypeCard, { type ModelActions } from './ModelTypeCard';

vi.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}));

const model = (
  modelId: string,
  isPermitted: boolean,
): ModelWithConfigResponseDto => ({
  modelId,
  permittedModelId: isPermitted ? `permit-${modelId}` : null,
  name: `model-${modelId}`,
  provider: 'azure',
  displayName: `Model ${modelId}`,
  type: 'image-generation',
  canStream: false,
  isReasoning: false,
  canUseTools: false,
  canVision: false,
  isPermitted,
  isAvailable: true,
  isDefault: false,
  anonymousOnly: isPermitted ? false : null,
  memoryAccess: isPermitted ? false : null,
  chatHistoryAccess: isPermitted ? false : null,
});

const actions = (): ModelActions => ({
  enableModel: vi.fn(),
  deletePermittedModel: vi.fn(),
  isEnabling: false,
  isDisabling: false,
});

describe(ModelTypeCard.name, () => {
  it('adds stable selectors only when a prefix is supplied', () => {
    const { rerender } = render(
      <ModelTypeCard
        type="image-generation"
        models={[model('selected', true)]}
        actions={actions()}
        testIdPrefix="team-model"
        isMemoryEnabled
      />,
    );

    expect(screen.getByTestId('team-model-image-generation-card')).toBeTruthy();
    expect(screen.getByTestId('team-model-selected-toggle')).toBeTruthy();

    rerender(
      <ModelTypeCard
        type="image-generation"
        models={[model('selected', true)]}
        actions={actions()}
        isMemoryEnabled
      />,
    );
    expect(screen.queryByTestId('team-model-image-generation-card')).toBeNull();
  });

  it('explains image model behaviour with a hint that other model types do not get', () => {
    const { rerender } = render(
      <ModelTypeCard
        type="image-generation"
        models={[model('selected', true)]}
        actions={actions()}
        isMemoryEnabled
      />,
    );

    expect(screen.getByTestId('model-type-card-hint-trigger')).toBeTruthy();

    rerender(
      <ModelTypeCard
        type="language"
        models={[model('selected', true)]}
        actions={actions()}
        isMemoryEnabled
      />,
    );

    expect(screen.queryByTestId('model-type-card-hint-trigger')).toBeNull();
  });

  it('offers the anonymous-only toggle for language models only', () => {
    const modelActions = { ...actions(), updatePermittedModel: vi.fn() };
    const { rerender } = render(
      <ModelTypeCard
        type="language"
        models={[model('selected', true)]}
        actions={modelActions}
        isMemoryEnabled
      />,
    );

    expect(screen.getByText('models.anonymousOnly')).toBeTruthy();

    for (const type of ['embedding', 'image-generation'] as const) {
      rerender(
        <ModelTypeCard
          type={type}
          models={[model('selected', true)]}
          actions={modelActions}
          isMemoryEnabled
        />,
      );
      expect(screen.queryByText('models.anonymousOnly')).toBeNull();
    }
  });

  it('offers the memory and past-chat access switches only while the memory feature is on', () => {
    const modelActions = { ...actions(), updatePermittedModel: vi.fn() };
    const { rerender } = render(
      <ModelTypeCard
        type="language"
        models={[model('selected', true)]}
        actions={modelActions}
        isMemoryEnabled={false}
      />,
    );

    expect(
      screen.queryByTestId('model-selected-memory-access-toggle'),
    ).toBeNull();
    expect(
      screen.queryByTestId('model-selected-chat-history-access-toggle'),
    ).toBeNull();

    rerender(
      <ModelTypeCard
        type="language"
        models={[model('selected', true)]}
        actions={modelActions}
        isMemoryEnabled
      />,
    );
    expect(
      screen.getByTestId('model-selected-memory-access-toggle'),
    ).toBeTruthy();
    expect(
      screen.getByTestId('model-selected-chat-history-access-toggle'),
    ).toBeTruthy();
  });

  it('sends only the memory switch when it changes, so anonymous mode keeps its value', () => {
    const updatePermittedModel = vi.fn();
    render(
      <ModelTypeCard
        type="language"
        models={[model('selected', true)]}
        actions={{ ...actions(), updatePermittedModel }}
        isMemoryEnabled
      />,
    );

    fireEvent.click(screen.getByTestId('model-selected-memory-access-toggle'));

    expect(updatePermittedModel).toHaveBeenCalledWith({
      permittedModelId: 'permit-selected',
      memoryAccess: true,
    });
  });

  it('sends only the past-chat switch when it changes, so memory access and anonymous mode keep their values', () => {
    const updatePermittedModel = vi.fn();
    render(
      <ModelTypeCard
        type="language"
        models={[model('selected', true)]}
        actions={{ ...actions(), updatePermittedModel }}
        isMemoryEnabled
      />,
    );

    fireEvent.click(
      screen.getByTestId('model-selected-chat-history-access-toggle'),
    );

    expect(updatePermittedModel).toHaveBeenCalledWith({
      permittedModelId: 'permit-selected',
      chatHistoryAccess: true,
    });
  });

  it('shows the tier as the chat selector category and the model info card on hover', () => {
    render(
      <ModelTypeCard
        type="language"
        models={[
          {
            ...model('tiered', true),
            type: 'language',
            tier: 'high',
            description: 'Good for long documents',
          },
        ]}
        actions={actions()}
        isMemoryEnabled
      />,
    );

    expect(screen.getByText('models.category.high')).toBeTruthy();
    expect(screen.queryByLabelText(/models\.tierPerformance/)).toBeNull();
    expect(screen.queryByText('Good for long documents')).toBeNull();

    const trigger = screen.getByTestId('model-type-card-model-info-trigger');
    fireEvent.mouseEnter(trigger);

    expect(screen.getByText('Good for long documents')).toBeTruthy();
    expect(screen.getByText('models.tierUsage.high')).toBeTruthy();

    // A touch tap fires the hover and the click together.
    fireEvent.click(trigger);
    expect(screen.getByText('Good for long documents')).toBeTruthy();
  });

  it('lets callers disable alternatives while keeping the selected model removable', () => {
    const modelActions = actions();
    render(
      <ModelTypeCard
        type="image-generation"
        models={[model('selected', true), model('alternative', false)]}
        actions={modelActions}
        testIdPrefix="team-model"
        isToggleDisabled={(item) => !item.isPermitted}
        isMemoryEnabled
      />,
    );

    const selected = screen.getByTestId('team-model-selected-toggle');
    const alternative = screen.getByTestId('team-model-alternative-toggle');
    expect(selected.hasAttribute('disabled')).toBe(false);
    expect(alternative.hasAttribute('disabled')).toBe(true);

    fireEvent.click(selected);
    expect(modelActions.deletePermittedModel).toHaveBeenCalledWith(
      'permit-selected',
    );
  });

  it('lets an admin remove an unavailable permitted model but not enable an unavailable one', () => {
    const modelActions = actions();
    render(
      <ModelTypeCard
        type="embedding"
        models={[
          { ...model('stale', true), isAvailable: false },
          { ...model('removed', false), isAvailable: false },
        ]}
        actions={modelActions}
        testIdPrefix="model"
        isMemoryEnabled
      />,
    );

    const stale = screen.getByTestId('model-stale-toggle');
    const removed = screen.getByTestId('model-removed-toggle');
    expect(removed.hasAttribute('disabled')).toBe(true);
    expect(stale.hasAttribute('disabled')).toBe(false);

    fireEvent.click(stale);
    expect(modelActions.deletePermittedModel).toHaveBeenCalledWith(
      'permit-stale',
    );
  });
});
