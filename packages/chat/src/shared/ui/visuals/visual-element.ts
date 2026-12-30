import type { ReactNode } from 'react';
import type { VisualElementName, VisualElements } from '@ayunis/visual-answers';

/** The props of the component that renders a visual's element. */
export type VisualProps<Name extends VisualElementName> = Readonly<
  VisualElements[Name] & { children?: ReactNode }
>;
