import { useState, type SyntheticEvent } from 'react';
import { Pencil } from 'lucide-react';
import { Button } from '@ayunis/ui/components/button';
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

export interface EditMessageLabels {
  readonly action: string;
  readonly title: string;
  readonly description: string;
  readonly label: string;
  readonly submit: string;
  readonly cancel: string;
}

export interface EditMessageButtonProps {
  readonly labels: EditMessageLabels;
  readonly getText: () => string;
  readonly disabled: boolean;
  /** Resolves whether the new text was saved. */
  readonly onSave: (text: string) => Promise<boolean>;
}

/**
 * Opens the message in a dialog for editing. The dialog stays open until the
 * text was saved, so a failed save keeps it. The content stays mounted while
 * the dialog closes, so Radix can finish its cleanup of the page's pointer
 * events.
 */
export default function EditMessageButton({
  labels,
  getText,
  disabled,
  onSave,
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
        labels={labels}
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
            labels={labels}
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
  labels,
  disabled,
  onOpen,
}: Readonly<{
  labels: EditMessageLabels;
  disabled: boolean;
  onOpen: () => void;
}>) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          className="h-7 w-7 mt-1"
          disabled={disabled}
          onClick={onOpen}
          aria-label={labels.action}
          data-testid="message-edit"
        >
          <Pencil className="h-3.5 w-3.5" />
        </Button>
      </TooltipTrigger>
      <TooltipContent>{labels.action}</TooltipContent>
    </Tooltip>
  );
}

function EditMessageContent({
  labels,
  original,
  saving,
  onCancel,
  onSave,
}: Readonly<{
  labels: EditMessageLabels;
  original: string;
  saving: boolean;
  onCancel: () => void;
  onSave: (text: string) => void;
}>) {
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
          <DialogTitle>{labels.title}</DialogTitle>
          <DialogDescription>{labels.description}</DialogDescription>
        </DialogHeader>
        <Textarea
          value={text}
          readOnly={saving}
          onChange={(event) => setText(event.target.value)}
          aria-label={labels.label}
          className="max-h-[50vh] overflow-y-auto"
          data-testid="message-edit-input"
        />
        <EditMessageActions
          labels={labels}
          saving={saving}
          canSave={canSave}
          onCancel={onCancel}
        />
      </form>
    </DialogContent>
  );
}

function EditMessageActions({
  labels,
  saving,
  canSave,
  onCancel,
}: Readonly<{
  labels: EditMessageLabels;
  saving: boolean;
  canSave: boolean;
  onCancel: () => void;
}>) {
  return (
    <DialogFooter>
      <Button
        type="button"
        variant="outline"
        disabled={saving}
        onClick={onCancel}
      >
        {labels.cancel}
      </Button>
      <Button
        type="submit"
        disabled={!canSave}
        data-testid="message-edit-submit"
      >
        {labels.submit}
      </Button>
    </DialogFooter>
  );
}
