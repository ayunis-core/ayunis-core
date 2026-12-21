import deAcademy from '#/locales/de/academy.json';
import deChat from '#/locales/de/chat.json';
import deChats from '#/locales/de/chats.json';
import deCommon from '#/locales/de/common.json';
import enAcademy from '#/locales/en/academy.json';
import enChat from '#/locales/en/chat.json';
import enChats from '#/locales/en/chats.json';
import enCommon from '#/locales/en/common.json';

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
