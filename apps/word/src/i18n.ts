import i18next, { type i18n } from 'i18next';
import { initReactI18next } from 'react-i18next';
import { compactChatTranslationResources } from '@ayunis/chat/i18n';
import { resolveOfficeAddinLanguage } from '@ayunis/office-addin/language';
import de from '@/locales/de.json';
import english from '@/locales/en.json';

const en: typeof de = english;

export function createWordI18n(displayLanguage: string): i18n {
  const language = resolveOfficeAddinLanguage(displayLanguage);
  const instance = i18next.createInstance();
  void instance.use(initReactI18next).init({
    lng: language,
    fallbackLng: 'de',
    defaultNS: 'word',
    resources: {
      de: { ...compactChatTranslationResources.de, word: de },
      en: { ...compactChatTranslationResources.en, word: en },
    },
    interpolation: { escapeValue: false },
    initAsync: false,
  });
  document.documentElement.lang = language;
  return instance;
}
