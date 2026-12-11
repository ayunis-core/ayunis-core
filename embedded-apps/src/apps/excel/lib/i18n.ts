import i18next, { type i18n } from 'i18next';
import { initReactI18next } from 'react-i18next';
import { compactChatTranslationResources } from '@/conversation/i18n';
import { resolveOfficeAddinLanguage } from '@/shared/office/language';
import deExcel from '@/apps/excel/locales/de/excel.json';
import enExcel from '@/apps/excel/locales/en/excel.json';

export function createExcelI18n(displayLanguage: string): i18n {
  const instance = i18next.createInstance();
  void instance.use(initReactI18next).init({
    lng: resolveOfficeAddinLanguage(displayLanguage),
    fallbackLng: 'de',
    defaultNS: 'excel',
    resources: {
      de: { ...compactChatTranslationResources.de, excel: deExcel },
      en: { ...compactChatTranslationResources.en, excel: enExcel },
    },
    interpolation: { escapeValue: false },
    initAsync: false,
  });
  document.documentElement.lang = resolveOfficeAddinLanguage(displayLanguage);
  return instance;
}
