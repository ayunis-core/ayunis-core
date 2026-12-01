import { StrictMode, type ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import { I18nextProvider } from 'react-i18next';
import {
  createOfficeAddinRuntime,
  type OfficeAddinRuntime,
  type OfficeAddinRuntimeConfig,
} from './runtime';

export function mountOfficeAddin(
  config: OfficeAddinRuntimeConfig,
  render: (runtime: OfficeAddinRuntime) => ReactNode,
): void {
  const root = document.getElementById('app');
  if (!root) return;
  const runtime = createOfficeAddinRuntime(config);
  createRoot(root).render(
    <StrictMode>
      <I18nextProvider i18n={runtime.i18n}>{render(runtime)}</I18nextProvider>
    </StrictMode>,
  );
}
