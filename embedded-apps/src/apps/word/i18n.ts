import i18next, { type i18n } from 'i18next';
import { initReactI18next } from 'react-i18next';
import { compactChatTranslationResources } from '@/conversation/i18n';
import { resolveOfficeAddinLanguage } from '@/shared/office/language';
import de from '@/apps/word/locales/de.json';
import english from '@/apps/word/locales/en.json';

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
