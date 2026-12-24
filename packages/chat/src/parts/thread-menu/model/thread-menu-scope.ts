import { createContext, useContext } from 'react';

/** What the items of a thread's menu act on. */
export interface ThreadMenuScope {
  readonly threadId: string;
  readonly requestRename: () => void;
  readonly requestDelete: () => void;
  /**
   * Opens a dialog of the host once the menu has closed, so focus doesn't
   * return to the menu's trigger, e.g. for an item that creates something.
   */
  readonly openDialog: (open: () => void) => void;
}

export const ThreadMenuScopeContext = createContext<ThreadMenuScope | null>(
  null,
);

export function useThreadMenu(): ThreadMenuScope {
  const scope = useContext(ThreadMenuScopeContext);
  if (!scope) throw new Error('Render the menu items inside ThreadMenu.Root');
  return scope;
}
