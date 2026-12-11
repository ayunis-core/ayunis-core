/* eslint-disable react-refresh/only-export-components -- This module exports the cohesive component contract used by its consumers. */
import { createContext, useContext } from 'react';
import type { ReactNode } from 'react';
import type { SourceCitation } from '@/shared/lib/markdown/source-citation';

export type SourceCitationClickHandler = (citation: SourceCitation) => void;

const SourceCitationContext = createContext<
  SourceCitationClickHandler | undefined
>(undefined);

interface SourceCitationProviderProps {
  readonly onCitationClick?: SourceCitationClickHandler;
  readonly children: ReactNode;
}

export function SourceCitationProvider({
  onCitationClick,
  children,
}: SourceCitationProviderProps) {
  return (
    <SourceCitationContext.Provider value={onCitationClick}>
      {children}
    </SourceCitationContext.Provider>
  );
}

export function useSourceCitationClick():
  SourceCitationClickHandler | undefined {
  return useContext(SourceCitationContext);
}
