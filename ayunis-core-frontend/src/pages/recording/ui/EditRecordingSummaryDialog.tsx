import { useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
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
import { Textarea } from '@ayunis/ui/components/textarea';
import { useEditRecordingSummary } from '@/pages/recording/api';
import {
  editRecordingSummaryFormSchema,
  type EditRecordingSummaryFormValues,
} from '@/pages/recording/model/editRecordingSummaryFormSchema';

export function EditRecordingSummaryDialog({
  recordingId,
  summaryId,
  content,
  open,
  onOpenChange,
}: Readonly<{
  recordingId: string;
  summaryId: string;
  content: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}>) {
  const { t } = useTranslation('recordings');
  const form = useForm<EditRecordingSummaryFormValues>({
    resolver: zodResolver(editRecordingSummaryFormSchema(t)),
    defaultValues: { content },
  });
  const { editSummary, isSaving } = useEditRecordingSummary(
    recordingId,
    summaryId,
    form,
    () => onOpenChange(false),
  );

  useEffect(() => {
    if (open) form.reset({ content });
  }, [open, content, form]);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        className="sm:max-w-3xl"
        data-testid="recording-summary-edit-dialog"
      >
        <Form {...form}>
          <form onSubmit={(e) => void form.handleSubmit(editSummary)(e)}>
            <DialogHeader>
              <DialogTitle>{t('detail.summary.edit.title')}</DialogTitle>
              <DialogDescription>
                {t('detail.summary.edit.description')}
              </DialogDescription>
            </DialogHeader>
            <div className="py-4">
              <FormField
                control={form.control}
                name="content"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel className="sr-only">
                      {t('detail.summary.edit.contentLabel')}
                    </FormLabel>
                    <FormControl>
                      <Textarea
                        className="h-[60vh] resize-none font-mono text-sm"
                        data-testid="recording-summary-edit-content"
                        {...field}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => onOpenChange(false)}
              >
                {t('detail.summary.edit.cancel')}
              </Button>
              <Button
                type="submit"
                disabled={isSaving}
                data-testid="recording-summary-edit-save"
              >
                {isSaving
                  ? t('detail.summary.edit.saving')
                  : t('detail.summary.edit.save')}
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
