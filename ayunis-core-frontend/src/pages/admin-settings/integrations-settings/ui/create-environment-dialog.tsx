import { useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import type { EnvironmentWithSetupTokenResponseDto } from '@ayunis/api-client';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@ayunis/ui/components/dialog';
import { Form } from '@ayunis/ui/components/form';
import { Button } from '@ayunis/ui/components/button';
import { useCreateEnvironment } from '@/pages/admin-settings/integrations-settings/api/useCreateEnvironment';
import type { CreateEnvironmentFormData } from '@/pages/admin-settings/integrations-settings/model/environments';
import { CreateEnvironmentFields } from './create-environment-fields';

interface CreateEnvironmentDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onCreated: (result: EnvironmentWithSetupTokenResponseDto) => void;
}

function CreateEnvironmentFooter({
  isCreating,
  onCancel,
}: Readonly<{ isCreating: boolean; onCancel: () => void }>) {
  const { t } = useTranslation('admin-settings-environments');
  return (
    <DialogFooter>
      <Button type="button" variant="outline" onClick={onCancel}>
        {t('createDialog.cancel')}
      </Button>
      <Button
        type="submit"
        disabled={isCreating}
        data-testid="environment-create-submit"
      >
        {isCreating ? t('createDialog.creating') : t('createDialog.create')}
      </Button>
    </DialogFooter>
  );
}

export function CreateEnvironmentDialog({
  open,
  onOpenChange,
  onCreated,
}: Readonly<CreateEnvironmentDialogProps>) {
  const { t } = useTranslation('admin-settings-environments');
  const form = useForm<CreateEnvironmentFormData>({
    defaultValues: { name: '', description: '' },
  });
  const { createEnvironment, isCreating } = useCreateEnvironment(
    form,
    (result) => {
      form.reset();
      onCreated(result);
    },
  );

  const handleOpenChange = (nextOpen: boolean) => {
    if (!nextOpen && !isCreating) form.reset();
    onOpenChange(nextOpen);
  };

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="sm:max-w-[480px]">
        <DialogHeader>
          <DialogTitle>{t('createDialog.title')}</DialogTitle>
          <DialogDescription>{t('createDialog.description')}</DialogDescription>
        </DialogHeader>
        <Form {...form}>
          <form
            onSubmit={(e) => void form.handleSubmit(createEnvironment)(e)}
            className="space-y-4"
          >
            <CreateEnvironmentFields form={form} disabled={isCreating} />
            <CreateEnvironmentFooter
              isCreating={isCreating}
              onCancel={() => handleOpenChange(false)}
            />
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
