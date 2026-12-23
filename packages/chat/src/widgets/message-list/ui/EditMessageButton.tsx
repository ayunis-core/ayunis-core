import { useState, type SyntheticEvent } from 'react';
import { Pencil } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Button } from '@ayunis/ui/components/button';
import { cn } from '@ayunis/ui/lib/cn';
import { Textarea } from '@ayunis/ui/components/textarea';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@ayunis/ui/components/dialog';
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from '@ayunis/ui/components/tooltip';

interface EditMessageButtonProps {
  readonly getText: () => string;
  readonly disabled: boolean;
  /** Resolves whether the new text was saved. */
  readonly onSave: (text: string) => Promise<boolean>;
  readonly className?: string;
}

/**
 * Opens the message in a dialog for editing. The dialog stays open until the
 * text was saved, so a failed save keeps it. The content stays mounted while
 * the dialog closes, so Radix can finish its cleanup of the page's pointer
 * events.
 */
export default function EditMessageButton({
  getText,
  disabled,
  onSave,
  className,
}: EditMessageButtonProps) {
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [opened, setOpened] = useState<{ original: string; count: number }>();
  async function save(text: string) {
    setSaving(true);
    const saved = await onSave(text);
    setSaving(false);
    if (saved) setOpen(false);
  }
  return (
    <>
      <EditMessageTrigger
        className={className}
        editing={open}
        disabled={disabled}
        onOpen={() => {
          setOpened((previous) => ({
            original: getText(),
            count: (previous?.count ?? 0) + 1,
          }));
          setOpen(true);
        }}
      />
      <Dialog
        open={open}
        onOpenChange={(next) => {
          if (!saving) setOpen(next);
        }}
      >
        {opened && (
          <EditMessageContent
            key={opened.count}
            original={opened.original}
            saving={saving}
            onCancel={() => setOpen(false)}
            onSave={(text) => void save(text)}
          />
        )}
      </Dialog>
    </>
  );
}

function EditMessageTrigger({
  className,
  editing,
  disabled,
  onOpen,
}: Readonly<{
  className?: string;
  editing: boolean;
  disabled: boolean;
  onOpen: () => void;
}>) {
  const { t } = useTranslation('chat');
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          className={cn('h-7 w-7 mt-1', className)}
          disabled={disabled}
          onClick={onOpen}
          data-editing={editing}
          aria-label={t('chat.editMessage.action')}
          data-testid="message-edit"
        >
          <Pencil className="h-3.5 w-3.5" />
        </Button>
      </TooltipTrigger>
      <TooltipContent>{t('chat.editMessage.action')}</TooltipContent>
    </Tooltip>
  );
}

function EditMessageContent({
  original,
  saving,
  onCancel,
  onSave,
}: Readonly<{
  original: string;
  saving: boolean;
  onCancel: () => void;
  onSave: (text: string) => void;
}>) {
  const { t } = useTranslation('chat');
  const [text, setText] = useState(original);
  const canSave = !saving && text.trim() !== '' && text !== original;
  function submit(event: SyntheticEvent) {
    event.preventDefault();
    if (canSave) onSave(text);
  }
  return (
    <DialogContent size="wide">
      <form onSubmit={submit} className="grid gap-4">
        <DialogHeader>
          <DialogTitle>{t('chat.editMessage.title')}</DialogTitle>
          <DialogDescription>
            {t('chat.editMessage.description')}
          </DialogDescription>
        </DialogHeader>
        <Textarea
          value={text}
          readOnly={saving}
          onChange={(event) => setText(event.target.value)}
          aria-label={t('chat.editMessage.label')}
          className="max-h-[50vh] overflow-y-auto"
          data-testid="message-edit-input"
        />
        <EditMessageActions
          saving={saving}
          canSave={canSave}
          onCancel={onCancel}
        />
      </form>
    </DialogContent>
  );
}

function EditMessageActions({
  saving,
  canSave,
  onCancel,
}: Readonly<{ saving: boolean; canSave: boolean; onCancel: () => void }>) {
  const { t } = useTranslation('chat');
  return (
    <DialogFooter>
      <Button
        type="button"
        variant="outline"
        disabled={saving}
        onClick={onCancel}
      >
        {t('chat.cancelText')}
      </Button>
      <Button
        type="submit"
        disabled={!canSave}
        data-testid="message-edit-submit"
      >
        {t('chat.editMessage.submit')}
      </Button>
    </DialogFooter>
  );
}
