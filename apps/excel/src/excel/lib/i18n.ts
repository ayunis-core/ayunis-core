import i18next, { type i18n } from "i18next";
import { initReactI18next } from "react-i18next";
import { compactChatTranslationResources } from "@ayunis/chat/i18n";
import { officeAddinTranslationResources } from "@ayunis/office-addin/i18n";
import { resolveOfficeAddinLanguage } from "@ayunis/office-addin/language";
import deExcel from "@/excel/locales/de/excel.json";
import enExcel from "@/excel/locales/en/excel.json";

export function createExcelI18n(displayLanguage: string): i18n {
  const instance = i18next.createInstance();
  void instance.use(initReactI18next).init({
    lng: resolveOfficeAddinLanguage(displayLanguage),
    fallbackLng: "de",
    defaultNS: "excel",
    resources: {
      de: {
        ...compactChatTranslationResources.de,
        ...officeAddinTranslationResources.de,
        excel: deExcel,
      },
      en: {
        ...compactChatTranslationResources.en,
        ...officeAddinTranslationResources.en,
        excel: enExcel,
      },
    },
    interpolation: { escapeValue: false },
    initAsync: false,
  });
  document.documentElement.lang = resolveOfficeAddinLanguage(displayLanguage);
  return instance;
}
