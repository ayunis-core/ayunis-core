import { useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { Trash2 } from 'lucide-react';
import type { EnvironmentResponseDto } from '@ayunis/api-client';
import { Button } from '@ayunis/ui/components/button';
import { Form } from '@ayunis/ui/components/form';
import SettingsLayout from '@/pages/admin-settings/admin-settings-layout';
import { useDeleteEnvironment } from '@/pages/admin-settings/environment-detail/api/useDeleteEnvironment';
import { useEnvironment } from '@/pages/admin-settings/environment-detail/api/useEnvironment';
import { useUpdateEnvironment } from '@/pages/admin-settings/environment-detail/api/useUpdateEnvironment';
import { toEnvironmentFormFields } from '@/pages/admin-settings/environment-detail/lib/environment-form';
import type { EnvironmentFormFields } from '@/pages/admin-settings/environment-detail/model/types';
import { EnvironmentAccessFields } from './EnvironmentAccessFields';
import { EnvironmentConfirmationFields } from './EnvironmentConfirmationFields';
import { EnvironmentConnectionCard } from './EnvironmentConnectionCard';
import { EnvironmentGeneralFields } from './EnvironmentGeneralFields';
import { EnvironmentManifestCard } from './EnvironmentManifestCard';

interface EnvironmentProps {
  environment: EnvironmentResponseDto;
}

function DeleteEnvironmentButton({ environment }: Readonly<EnvironmentProps>) {
  const { t } = useTranslation('admin-settings-environments');
  const { deleteEnvironment, isDeleting } = useDeleteEnvironment();
  return (
    <Button
      variant="outline"
      onClick={() => deleteEnvironment(environment.id, environment.name)}
      disabled={isDeleting}
      data-testid="environment-delete"
    >
      <Trash2 className="h-4 w-4" />
      {t('detail.delete')}
    </Button>
  );
}

function EnvironmentForm({ environment }: Readonly<EnvironmentProps>) {
  const { t } = useTranslation('admin-settings-environments');
  const form = useForm<EnvironmentFormFields>({
    defaultValues: toEnvironmentFormFields(environment),
  });
  const { updateEnvironment, isUpdating } = useUpdateEnvironment(
    environment.id,
    form,
  );

  return (
    <Form {...form}>
      <form
        onSubmit={(e) => void form.handleSubmit(updateEnvironment)(e)}
        className="space-y-6"
      >
        <EnvironmentGeneralFields
          form={form}
          descriptionFromInstructions={environment.descriptionFromInstructions}
        />
        <EnvironmentAccessFields form={form} />
        <EnvironmentConfirmationFields
          form={form}
          manifest={environment.manifest}
        />
        <div className="flex justify-end">
          <Button
            type="submit"
            disabled={isUpdating || !form.formState.isDirty}
            data-testid="environment-save"
          >
            {isUpdating ? t('detail.saving') : t('detail.save')}
          </Button>
        </div>
      </form>
    </Form>
  );
}

function EnvironmentDetail({ environment }: Readonly<EnvironmentProps>) {
  const { t } = useTranslation('admin-settings-environments');
  return (
    <SettingsLayout
      breadcrumbs={[
        {
          label: t('detail.breadcrumb'),
          href: '/admin-settings/integrations',
          search: { tab: 'remote-environments' },
        },
        { label: environment.name },
      ]}
      action={<DeleteEnvironmentButton environment={environment} />}
    >
      <div className="space-y-6">
        <EnvironmentConnectionCard environment={environment} />
        <EnvironmentForm environment={environment} />
        <EnvironmentManifestCard environment={environment} />
      </div>
    </SettingsLayout>
  );
}

export function EnvironmentDetailPage({
  environmentId,
}: Readonly<{ environmentId: string }>) {
  const { environment } = useEnvironment(environmentId);
  if (!environment) return <SettingsLayout>{null}</SettingsLayout>;
  return <EnvironmentDetail key={environment.id} environment={environment} />;
}
