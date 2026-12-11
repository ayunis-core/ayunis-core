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
import { Textarea } from '@ayunis/ui/components/textarea';
import { useSendFeedback } from '@/widgets/app-sidebar/api/useSendFeedback';
import type { FeedbackFormFields } from '@/widgets/app-sidebar/model/feedback-form-fields';
import { FeedbackAreasField } from './FeedbackAreasField';

interface FeedbackDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function FeedbackDialog({
  open,
  onOpenChange,
}: Readonly<FeedbackDialogProps>) {
  const { t } = useTranslation('common');
  const form = useForm<FeedbackFormFields>({
    defaultValues: { message: '', areas: [] },
  });
  const { sendFeedback, isSending } = useSendFeedback(form, () => {
    onOpenChange(false);
    form.reset();
  });

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent data-testid="feedback-dialog" showCloseButton={!isSending}>
        <DialogHeader>
          <DialogTitle>{t('feedback.title')}</DialogTitle>
          <DialogDescription>{t('feedback.description')}</DialogDescription>
        </DialogHeader>
        <Form {...form}>
          <form
            onSubmit={(event) => void form.handleSubmit(sendFeedback)(event)}
            className="space-y-5"
          >
            <FeedbackAreasField form={form} disabled={isSending} />
            <FormField
              control={form.control}
              name="message"
              rules={{
                validate: (value) =>
                  value.trim().length > 0 ||
                  t('feedback.validation.message.matches'),
                maxLength: {
                  value: 5000,
                  message: t('feedback.validation.message.maxLength'),
                },
              }}
              render={({ field }) => (
                <FormItem>
                  <FormLabel>{t('feedback.message')}</FormLabel>
                  <FormControl>
                    <Textarea
                      {...field}
                      data-testid="feedback-message"
                      rows={5}
                      maxLength={5000}
                      disabled={isSending}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                disabled={isSending}
                onClick={() => onOpenChange(false)}
              >
                {t('feedback.cancel')}
              </Button>
              <Button
                type="submit"
                disabled={isSending}
                data-testid="feedback-submit"
              >
                {isSending ? t('feedback.sending') : t('sidebar.sendFeedback')}
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
