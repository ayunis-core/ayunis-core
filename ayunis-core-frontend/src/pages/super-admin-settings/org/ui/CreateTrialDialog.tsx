import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@ayunis/ui/components/dialog';
import {
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@ayunis/ui/components/form';
import { Input } from '@ayunis/ui/components/input';
import { Button } from '@ayunis/ui/components/button';
import { useTranslation } from 'react-i18next';
import useSuperAdminTrialCreate from '@/pages/super-admin-settings/org/api/useSuperAdminTrialCreate';

interface CreateTrialDialogProps {
  trigger: React.ReactNode;
  orgId: string;
}

export default function CreateTrialDialog({
  trigger,
  orgId,
}: Readonly<CreateTrialDialogProps>) {
  const { t } = useTranslation('super-admin-settings-org');
  const { form, handleSubmit } = useSuperAdminTrialCreate({ orgId });

  const handleCancel = () => {
    form.reset();
  };

  return (
    <Dialog>
      <DialogTrigger asChild>{trigger}</DialogTrigger>
      <DialogContent className="sm:max-w-[400px]">
        <DialogHeader>
          <DialogTitle>{t('trialDialog.title')}</DialogTitle>
          <DialogDescription>{t('trialDialog.description')}</DialogDescription>
        </DialogHeader>
        <Form {...form}>
          <form
            onSubmit={(event) => {
              void handleSubmit(event);
            }}
            className="space-y-6"
          >
            <FormField
              control={form.control}
              name="creditAllowance"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>{t('trialDialog.creditAllowanceLabel')}</FormLabel>
                  <FormControl>
                    <Input
                      type="number"
                      placeholder={t('trialDialog.creditAllowancePlaceholder')}
                      {...field}
                    />
                  </FormControl>
                  <FormDescription>
                    {t('trialDialog.creditAllowanceDescription')}
                  </FormDescription>
                  <FormMessage />
                </FormItem>
              )}
            />
            <DialogFooter>
              <DialogClose asChild>
                <Button
                  type="button"
                  variant="outline"
                  onClick={handleCancel}
                  disabled={form.formState.isSubmitting}
                >
                  {t('billingInfo.cancel')}
                </Button>
              </DialogClose>
              <Button type="submit" disabled={form.formState.isSubmitting}>
                {form.formState.isSubmitting
                  ? t('trialDialog.creating')
                  : t('trialDialog.createTrial')}
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
