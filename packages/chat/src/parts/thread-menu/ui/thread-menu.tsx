import { useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { MoreVertical, Pencil, Trash2 } from 'lucide-react';
import { Button } from '@ayunis/ui/components/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@ayunis/ui/components/dropdown-menu';
import { useThread, type ConversationThreadState } from '#/engine/index.ts';
import { useMenuDialogTransition } from '#/shared/lib/use-menu-dialog-transition.ts';
import { useConfirmDialog } from '#/shared/ui/confirm-dialog.tsx';
import {
  RenameThreadDialog,
  useDeleteThread,
  useRenameThread,
} from '#/features/thread-actions/index.ts';
import {
  ThreadMenuScopeContext,
  useThreadMenu,
  type ThreadMenuScope,
} from '#/parts/thread-menu/model/thread-menu-scope.ts';

export interface ThreadMenuRootProps {
  readonly className?: string;
  /** The menu's items: `Rename`, `Delete` and the host's own. */
  readonly children?: ReactNode;
  /** The chat was deleted; the host leaves it. */
  readonly onThreadDeleted?: (threadId: string) => void;
}

/** Asks before deleting the chat, in the confirmation the chat uses everywhere. */
function useDeleteRequest(
  threadId: string,
  onThreadDeleted: ((threadId: string) => void) | undefined,
) {
  const { t } = useTranslation('chat');
  const deleteThread = useDeleteThread(onThreadDeleted);
  const { confirm, dialog } = useConfirmDialog();
  const requestDelete = () =>
    confirm({
      title: t('chat.deleteThreadTitle'),
      description: t('chat.deleteThreadDescription'),
      confirmText: t('chat.deleteText'),
      cancelText: t('chat.cancelText'),
      destructive: true,
      onConfirm: () => deleteThread(threadId),
    });
  return { requestDelete, dialog };
}

/**
 * The ⋮ menu of the surrounding thread's chat. Its items read the chat
 * through `useThreadMenu`; renaming and deleting ask in their dialogs.
 */
export function Root(props: ThreadMenuRootProps) {
  const thread = useThread();
  if (thread.kind !== 'thread') return null;
  return <LoadedRoot {...props} thread={thread} />;
}

function LoadedRoot({
  className,
  children,
  onThreadDeleted,
  thread,
}: ThreadMenuRootProps & { readonly thread: ConversationThreadState }) {
  const threadId = thread.thread.id;
  const [renaming, setRenaming] = useState(false);
  const rename = useRenameThread(() => setRenaming(false));
  const deletion = useDeleteRequest(threadId, onThreadDeleted);
  const transition = useMenuDialogTransition();
  const scope: ThreadMenuScope = {
    threadId,
    requestRename: () => setTimeout(() => setRenaming(true), 0),
    requestDelete: deletion.requestDelete,
    openDialog: transition.requestDialogOpen,
  };
  return (
    <ThreadMenuScopeContext.Provider value={scope}>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="ghost" size="icon" className={className}>
            <MoreVertical className="h-5 w-5 text-primary" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent
          align="end"
          onCloseAutoFocus={transition.handleCloseAutoFocus}
        >
          {children}
        </DropdownMenuContent>
      </DropdownMenu>
      <RenameThreadDialog
        open={renaming}
        onOpenChange={setRenaming}
        currentTitle={thread.title ?? null}
        busy={rename.isPending}
        onRename={(value) => rename.mutate({ threadId, title: value })}
      />
      {deletion.dialog}
    </ThreadMenuScopeContext.Provider>
  );
}

/** Renames the chat in a dialog. */
export function Rename() {
  const { t } = useTranslation('chat');
  const { requestRename } = useThreadMenu();
  return (
    <DropdownMenuItem onClick={requestRename}>
      <Pencil className="h-4 w-4" />
      <span>{t('chat.renameThread')}</span>
    </DropdownMenuItem>
  );
}

/** Deletes the chat after a confirmation. */
export function Delete() {
  const { t } = useTranslation('chat');
  const { requestDelete } = useThreadMenu();
  return (
    <DropdownMenuItem onClick={requestDelete} variant="destructive">
      <Trash2 />
      <span>{t('chat.deleteThread')}</span>
    </DropdownMenuItem>
  );
}
