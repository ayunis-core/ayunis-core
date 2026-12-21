import * as XyFlow from '@xyflow/react';
import * as Lucide from 'lucide-react';
import * as React from 'react';
import * as Recharts from 'recharts';
import * as Kit from './kit';
import { asEsModule } from './modules';
import type { AllowedModule, DeckAllowedModule } from './reference';
import * as Slides from './slides';

type Libraries<Name extends string> = Readonly<
  Record<Name, Readonly<Record<string, unknown>>>
>;

export const LIBRARIES: Libraries<AllowedModule> = {
  react: asEsModule(React),
  recharts: asEsModule(Recharts),
  'lucide-react': asEsModule(Lucide),
  '@xyflow/react': asEsModule(XyFlow),
  '@ayunis/ui': asEsModule(Kit),
};

/** A slide may import what a JSX artifact may, plus the slide kit. */
export const DECK_LIBRARIES: Libraries<DeckAllowedModule> = {
  ...LIBRARIES,
  '@ayunis/slides': asEsModule(Slides),
};
