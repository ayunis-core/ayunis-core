import * as XyFlow from '@xyflow/react';
import * as Lucide from 'lucide-react';
import * as React from 'react';
import * as Recharts from 'recharts';
import * as Kit from './kit';
import { asEsModule } from './modules';
import type { AllowedModule } from './reference';

export const LIBRARIES: Readonly<
  Record<AllowedModule, Readonly<Record<string, unknown>>>
> = {
  react: asEsModule(React),
  recharts: asEsModule(Recharts),
  'lucide-react': asEsModule(Lucide),
  '@xyflow/react': asEsModule(XyFlow),
  '@ayunis/ui': asEsModule(Kit),
};
