import { createContext, useContext } from 'react';

export interface SetupProgress {
  tested: boolean;
  embedded: boolean;
  markTested: () => void;
  markEmbedded: () => void;
}

const idle: SetupProgress = {
  tested: false,
  embedded: false,
  markTested: () => undefined,
  markEmbedded: () => undefined,
};

export const SetupProgressContext = createContext<SetupProgress>(idle);

export function useSetupProgress() {
  return useContext(SetupProgressContext);
}
