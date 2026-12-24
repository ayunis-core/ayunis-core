import i18next, { type i18n } from 'i18next';
import { initReactI18next } from 'react-i18next';
import { officeAddinTranslationResources } from '@ayunis/office-addin/i18n';
import { resolveOfficeAddinLanguage } from '@ayunis/office-addin/language';
import { compactChatTranslationResources } from '@ayunis/chat/i18n';
import deOutlook from '@/outlook/locales/de/outlook.json';
import enOutlook from '@/outlook/locales/en/outlook.json';
import deChatOverlay from '@/outlook/locales/de/chat-overlay.json';
import enChatOverlay from '@/outlook/locales/en/chat-overlay.json';

type ChatResource = (typeof compactChatTranslationResources)['de']['chat'];
type ChatOverlay = typeof deChatOverlay;

function withOutlookChat(
  shared: ChatResource,
  overlay: ChatOverlay,
): ChatResource & ChatOverlay {
  return {
    ...shared,
    chat: { ...shared.chat, ...overlay.chat },
    newChat: { ...shared.newChat, ...overlay.newChat },
  };
}

/**
 * The add-in pages don't load the app's i18n setup with its many namespaces;
 * they follow Outlook's display language instead of the app's stored choice.
 */
export function createOutlookI18n(displayLanguage: string): i18n {
  const instance = i18next.createInstance();
  void instance.use(initReactI18next).init({
    lng: resolveOfficeAddinLanguage(displayLanguage),
    fallbackLng: 'de',
    defaultNS: 'outlook',
    resources: {
      de: {
        ...compactChatTranslationResources.de,
        ...officeAddinTranslationResources.de,
        outlook: deOutlook,
        chat: withOutlookChat(
          compactChatTranslationResources.de.chat,
          deChatOverlay,
        ),
      },
      en: {
        ...compactChatTranslationResources.en,
        ...officeAddinTranslationResources.en,
        outlook: enOutlook,
        chat: withOutlookChat(
          compactChatTranslationResources.en.chat,
          enChatOverlay,
        ),
      },
    },
    interpolation: { escapeValue: false },
    initAsync: false,
  });
  document.documentElement.lang = resolveOfficeAddinLanguage(displayLanguage);
  return instance;
}
