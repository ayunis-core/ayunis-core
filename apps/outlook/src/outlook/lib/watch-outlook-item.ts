import { notifyOutlookItemChanged } from '@/features/outlook-tools';
import { officeReady } from '@ayunis/office-addin/office';

function addItemChangedHandler(): () => void {
  try {
    const { mailbox } = Office.context;
    const event = Office.EventType.ItemChanged;
    let listening = true;
    mailbox.addHandlerAsync(event, () => {
      if (listening) notifyOutlookItemChanged();
    });
    return () => {
      listening = false;
      try {
        mailbox.removeHandlerAsync(event);
      } catch {
        // The pane may be closing.
      }
    };
  } catch {
    return () => undefined;
  }
}

/**
 * Tells the mail tools when a pinned pane moves to another email, so a draft
 * card stops offering to reply to the email it was not written for.
 */
export function watchOutlookItem(): () => void {
  let stop: (() => void) | undefined;
  let stopped = false;
  void officeReady().then(
    () => {
      if (!stopped) stop = addItemChangedHandler();
    },
    () => undefined,
  );
  return () => {
    stopped = true;
    stop?.();
  };
}
