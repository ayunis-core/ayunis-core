import { createContext } from 'react';

/** Called once code of an answer was copied, for a host that counts it. */
export const CodeCopiedContext = createContext<(() => void) | undefined>(
  undefined,
);
