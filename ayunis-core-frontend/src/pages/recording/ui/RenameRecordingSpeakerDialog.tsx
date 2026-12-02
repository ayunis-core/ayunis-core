import { useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { Button } from '@ayunis/ui/components/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@ayunis/ui/components/dialog';
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@ayunis/ui/components/form';
import { Input } from '@ayunis/ui/components/input';
import type { RecordingSpeakerDto } from '@ayunis/api-client/schemas';
import { useRenameRecordingSpeaker } from '@/pages/recording/api';
import type { RenameRecordingSpeakerFormFields } from '@/pages/recording/model/types';

/** Names the speaker, or clears its name when left empty. */
export function RenameRecordingSpeakerDialog({
  recordingId,
  speaker,
  open,
  onClose,
}: Readonly<{
  recordingId: string;
  speaker: RecordingSpeakerDto | null;
  open: boolean;
  onClose: () => void;
}>) {
  const { t } = useTranslation('recordings');
  const form = useForm<RenameRecordingSpeakerFormFields>({
    defaultValues: { name: '' },
  });
  const { renameSpeaker, isSaving } = useRenameRecordingSpeaker(
    recordingId,
    form,
    onClose,
  );

  useEffect(() => {
    if (open && speaker) form.reset({ name: speaker.name ?? '' });
  }, [open, speaker, form]);

  const submit = (values: RenameRecordingSpeakerFormFields) => {
    if (speaker) renameSpeaker(speaker.label, values);
  };

  return (
    <Dialog open={open} onOpenChange={(next) => !next && onClose()}>
      <DialogContent data-testid="recording-speaker-rename-dialog">
        <Form {...form}>
          <form onSubmit={(e) => void form.handleSubmit(submit)(e)}>
            <DialogHeader>
              <DialogTitle>{t('detail.speakers.rename.title')}</DialogTitle>
              <DialogDescription>
                {t('detail.speakers.rename.description', {
                  fallback: t('detail.transcript.speaker', {
                    number: speaker?.number,
                  }),
                })}
              </DialogDescription>
            </DialogHeader>
            <div className="py-4">
              <FormField
                control={form.control}
                name="name"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>
                      {t('detail.speakers.rename.nameLabel')}
                    </FormLabel>
                    <FormControl>
                      <Input
                        autoFocus
                        data-testid="recording-speaker-rename-name"
                        {...field}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={onClose}>
                {t('detail.speakers.rename.cancel')}
              </Button>
              <Button
                type="submit"
                disabled={isSaving}
                data-testid="recording-speaker-rename-save"
              >
                {isSaving
                  ? t('detail.speakers.rename.saving')
                  : t('detail.speakers.rename.save')}
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
