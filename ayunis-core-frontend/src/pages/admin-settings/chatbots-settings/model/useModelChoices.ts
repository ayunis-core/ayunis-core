import { useMemo } from 'react';
import { getModeValue } from '@ayunis/chat/model-presentation';
import { useLanguageModels } from '@/features/models';

export function useModelChoices() {
  const { models } = useLanguageModels();
  return useMemo(
    () =>
      [
        { value: getModeValue('auto'), label: 'Auto' },
        ...models.flatMap((model) =>
          model.isPermitted && model.permittedModelId
            ? [{ value: model.permittedModelId, label: model.displayName }]
            : [],
        ),
      ].slice(0, 5),
    [models],
  );
}
