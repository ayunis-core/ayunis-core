import {
  currentOutlookItemKey,
  isReadItemKey,
} from '@/features/outlook-mail/tools/outlook-tools/index';

export function newChatDraftKey(itemKey = currentOutlookItemKey()) {
  return `new:${itemKey ?? ''}`;
}

// An ItemChanged lookup can leave the old composer visible briefly.
export function canOpenStartedChat(draftKey: string): boolean {
  const itemKey = currentOutlookItemKey();
  return (
    !itemKey ||
    itemKey === 'read:' ||
    !isReadItemKey(itemKey) ||
    draftKey === newChatDraftKey(null) ||
    draftKey === newChatDraftKey(itemKey)
  );
}
