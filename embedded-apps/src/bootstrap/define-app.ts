import type { ReactNode } from 'react';
import type { i18n } from 'i18next';

export interface AppRuntime {
  readonly i18n: i18n;
  dispose(): void;
}

export interface AppDefinition<Runtime extends AppRuntime = AppRuntime> {
  readonly id: string;
  readonly auth: (signal: AbortSignal) => Runtime | Promise<Runtime>;
  readonly render: (runtime: Runtime) => ReactNode;
}

export function defineApp<Runtime extends AppRuntime>(
  app: AppDefinition<Runtime>,
) {
  return app;
}
