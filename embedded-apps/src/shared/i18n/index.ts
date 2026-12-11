import deAcademy from '@/shared/i18n/locales/de/academy.json';
import deChat from '@/shared/i18n/locales/de/chat.json';
import deChats from '@/shared/i18n/locales/de/chats.json';
import deCommon from '@/shared/i18n/locales/de/common.json';
import enAcademy from '@/shared/i18n/locales/en/academy.json';
import enChat from '@/shared/i18n/locales/en/chat.json';
import enChats from '@/shared/i18n/locales/en/chats.json';
import enCommon from '@/shared/i18n/locales/en/common.json';

/** Compact chat-screen resources shared by narrow add-in hosts. */
export const compactChatTranslationResources = {
  de: {
    academy: deAcademy,
    chat: deChat,
    chats: deChats,
    common: deCommon,
  },
  en: {
    academy: enAcademy,
    chat: enChat,
    chats: enChats,
    common: enCommon,
  },
} as const;
