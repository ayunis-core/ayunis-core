import deAcademy from '@/conversation/locales/de/academy.json';
import deChat from '@/conversation/locales/de/chat.json';
import deChats from '@/conversation/locales/de/chats.json';
import deCommon from '@/conversation/locales/de/common.json';
import enAcademy from '@/conversation/locales/en/academy.json';
import enChat from '@/conversation/locales/en/chat.json';
import enChats from '@/conversation/locales/en/chats.json';
import enCommon from '@/conversation/locales/en/common.json';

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
