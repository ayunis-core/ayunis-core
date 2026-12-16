export const SOURCE_ELEMENT_ID = '__jsx-source';

export const SANDBOX_FRAME_TEST_ID = 'jsx-artifact-sandbox';

export type ColorScheme = 'light' | 'dark';

export const SandboxMessageType = {
  Ready: 'jsx-ready',
  Error: 'jsx-error',
  ExportPng: 'export-png',
  ExportPngResult: 'export-png-result',
  /** From the app: `{ scheme: 'light' | 'dark' }`. */
  ColorScheme: 'jsx-color-scheme',
} as const;
