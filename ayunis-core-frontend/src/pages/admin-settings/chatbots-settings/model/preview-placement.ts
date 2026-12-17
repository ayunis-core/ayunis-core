import { createContext, useContext } from 'react';
import { useFormContext, useWatch } from 'react-hook-form';
import type { BotSettings, Placement } from './chatbots';

export const PreviewPlacementContext = createContext<Placement | undefined>(
  undefined,
);

export function usePreviewPlacement(): Placement {
  const { control } = useFormContext<BotSettings>();
  const saved = useWatch({ control, name: 'placement' });
  return useContext(PreviewPlacementContext) ?? saved;
}
