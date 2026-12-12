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
import { Checkbox } from '@ayunis/ui/components/checkbox';
import { Button } from '@ayunis/ui/components/button';
import { useTranslation } from 'react-i18next';
import type { SuperAdminTrialResponseDto } from '@ayunis/api-client';
import useSuperAdminTrialUpdate from '@/pages/super-admin-settings/org/api/useSuperAdminTrialUpdate';

interface UpdateTrialDialogProps {
  trigger: React.ReactNode;
  orgId: string;
  trial: SuperAdminTrialResponseDto;
}

export default function UpdateTrialDialog({
  trigger,
  orgId,
  trial,
}: Readonly<UpdateTrialDialogProps>) {
  const { t } = useTranslation('super-admin-settings-org');
  const { form, handleSubmit, isPending } = useSuperAdminTrialUpdate({
    orgId,
    trial,
  });

  const handleCancel = () => {
    form.reset();
  };

  return (
    <Dialog>
      <DialogTrigger asChild>{trigger}</DialogTrigger>
      <DialogContent className="sm:max-w-[450px]">
        <DialogHeader>
          <DialogTitle>{t('trialUpdateDialog.title')}</DialogTitle>
          <DialogDescription>
            {t('trialUpdateDialog.description')}
          </DialogDescription>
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
                  <FormLabel>
                    {t('trialUpdateDialog.creditAllowanceLabel')}
                  </FormLabel>
                  <FormControl>
                    <Input
                      type="number"
                      placeholder={t(
                        'trialUpdateDialog.creditAllowancePlaceholder',
                      )}
                      {...field}
                    />
                  </FormControl>
                  <FormDescription>
                    {t('trialUpdateDialog.creditAllowanceDescription')}
                  </FormDescription>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="resetUsage"
              render={({ field }) => (
                <FormItem>
                  <div className="flex items-center gap-2">
                    <FormControl>
                      <Checkbox
                        checked={field.value}
                        onCheckedChange={(checked) =>
                          field.onChange(checked === true)
                        }
                        data-testid="trial-reset-usage"
                      />
                    </FormControl>
                    <FormLabel className="font-normal">
                      {t('trialUpdateDialog.resetUsageLabel')}
                    </FormLabel>
                  </div>
                  <FormDescription>
                    {t('trialUpdateDialog.resetUsageDescription')}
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
                  disabled={isPending}
                >
                  {t('billingInfo.cancel')}
                </Button>
              </DialogClose>
              <Button type="submit" disabled={isPending}>
                {isPending
                  ? t('trialUpdateDialog.updating')
                  : t('trialUpdateDialog.updateTrial')}
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
