/**
 * The Office chat pane's own copy, under the `officeAddin` namespace. Its
 * other copy comes from `@ayunis/chat/i18n`.
 */
export const officeAddinTranslationResources = {
  de: {
    officeAddin: {
      chatPane: {
        requestFailed:
          'Die Anfrage ist fehlgeschlagen. Versuchen Sie es erneut.',
        dismiss: 'Schließen',
        unavailable: 'Der Chat ist für dieses Konto nicht verfügbar.',
      },
    },
  },
  en: {
    officeAddin: {
      chatPane: {
        requestFailed: 'The request failed. Try again.',
        dismiss: 'Dismiss',
        unavailable: 'Chat is unavailable for this account.',
      },
    },
  },
} as const;
