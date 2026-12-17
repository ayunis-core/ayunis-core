import { useConfigureSuperAdminSso } from '@/pages/super-admin-settings/org/api/useConfigureSuperAdminSso';
import { useSetSuperAdminSsoEnabled } from '@/pages/super-admin-settings/org/api/useSetSuperAdminSsoEnabled';
import { useSetSuperAdminSsoJit } from '@/pages/super-admin-settings/org/api/useSetSuperAdminSsoJit';
import { useSuperAdminSsoConnection } from '@/pages/super-admin-settings/org/api/useSuperAdminSsoConnection';
import type { SsoConnectionFormFields } from '@/pages/super-admin-settings/org/model/types';
import { Alert, AlertDescription } from '@ayunis/ui/components/alert';
import { Badge } from '@ayunis/ui/components/badge';
import { Button } from '@ayunis/ui/components/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@ayunis/ui/components/card';
import { Checkbox } from '@ayunis/ui/components/checkbox';
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@ayunis/ui/components/form';
import { Input } from '@ayunis/ui/components/input';
import { Label } from '@ayunis/ui/components/label';
import { Skeleton } from '@ayunis/ui/components/skeleton';
import { Switch } from '@ayunis/ui/components/switch';
import { InfoIcon, PlusIcon, Trash2Icon } from 'lucide-react';
import { useEffect } from 'react';
import {
  useFieldArray,
  useForm,
  useFormContext,
  useWatch,
} from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import EnableSsoDialog from '@/pages/super-admin-settings/org/ui/EnableSsoDialog';
import { useSetSuperAdminLocalPasswordLogin } from '@/pages/super-admin-settings/org/api/useSetSuperAdminLocalPasswordLogin';
import RequireSsoControl from '@/pages/super-admin-settings/org/ui/RequireSsoControl';

interface SsoSectionProps {
  orgId: string;
}

function connectionStatusKey(
  connection: ReturnType<typeof useSuperAdminSsoConnection>['connection'],
) {
  if (!connection) return 'sso.status.notConfigured';
  return connection.enabled ? 'sso.status.enabled' : 'sso.status.disabled';
}

interface EmailDomainsFieldsProps {
  disabled: boolean;
  lockedCount: number;
  additionDisabled: boolean;
}

function EmailDomainsFields({
  disabled,
  lockedCount,
  additionDisabled,
}: Readonly<EmailDomainsFieldsProps>) {
  const { t } = useTranslation('super-admin-settings-org');
  const { clearErrors, control, formState } =
    useFormContext<SsoConnectionFormFields>();
  const { fields, append, remove } = useFieldArray({
    control,
    name: 'emailDomains',
  });
  const arrayError = formState.errors.emailDomains?.message;

  return (
    <div className="space-y-3 md:col-span-3">
      <FormLabel>{t('sso.emailDomains')}</FormLabel>
      {fields.map((item, index) => (
        <div className="flex items-start gap-2" key={item.id}>
          <FormField
            control={control}
            name={`emailDomains.${index}.value`}
            rules={{ required: t('sso.validation.emailDomains.required') }}
            render={({ field }) => (
              <FormItem className="flex-1">
                <FormControl>
                  <Input
                    data-testid={`sso-email-domain-${index}`}
                    placeholder="stadt.example"
                    aria-label={t('sso.domains.label', { number: index + 1 })}
                    disabled={disabled || index < lockedCount}
                    {...field}
                    onChange={(event) => {
                      clearErrors('emailDomains');
                      field.onChange(event);
                    }}
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          <Button
            type="button"
            variant="ghost"
            size="icon"
            aria-label={t('sso.domains.remove')}
            data-testid={`sso-remove-email-domain-${index}`}
            disabled={disabled || index < lockedCount || fields.length === 1}
            onClick={() => {
              clearErrors('emailDomains');
              remove(index);
            }}
          >
            <Trash2Icon />
          </Button>
        </div>
      ))}
      {typeof arrayError === 'string' && (
        <p role="alert" className="text-destructive text-sm font-medium">
          {arrayError}
        </p>
      )}
      <Button
        type="button"
        variant="outline"
        size="sm"
        data-testid="sso-add-email-domain"
        disabled={disabled || additionDisabled || fields.length >= 50}
        onClick={() => {
          clearErrors('emailDomains');
          append({ value: '' });
        }}
      >
        <PlusIcon />
        {t('sso.domains.add')}
      </Button>
    </div>
  );
}

export default function SsoSection({ orgId }: Readonly<SsoSectionProps>) {
  const { t } = useTranslation('super-admin-settings-org');
  const { connection, isLoading, isError } = useSuperAdminSsoConnection(orgId);
  const form = useForm<SsoConnectionFormFields>({
    defaultValues: {
      emailDomains: [{ value: '' }],
      zitadelOrgId: '',
      zitadelIdpId: '',
      domainVerified: false,
    },
  });
  const configure = useConfigureSuperAdminSso(orgId, form);
  const setEnabled = useSetSuperAdminSsoEnabled(orgId);
  const setJit = useSetSuperAdminSsoJit(orgId);
  const setLocalPasswordLogin = useSetSuperAdminLocalPasswordLogin(orgId);
  const domainVerified = useWatch({
    control: form.control,
    name: 'domainVerified',
  });
  const emailDomains = useWatch({
    control: form.control,
    name: 'emailDomains',
  });
  const zitadelIdpId = useWatch({
    control: form.control,
    name: 'zitadelIdpId',
  });

  // Keyed on the saved values rather than the connection object, so a JIT
  // refetch does not reset the form under an operator who is still typing.
  // Saved policy values are included because locking must discard unsaved
  // edits instead of displaying them as the active mapping.
  const savedEmailDomainsKey =
    connection?.emailDomains.map(({ emailDomain }) => emailDomain).join(',') ??
    '';
  const savedZitadelOrgId = connection?.zitadelOrgId ?? '';
  const savedZitadelIdpId = connection?.zitadelIdpId ?? '';
  const savedEnabled = connection?.enabled ?? false;
  const savedLocalPasswordLoginEnabled =
    connection?.localPasswordLoginEnabled ?? true;

  useEffect(() => {
    form.reset({
      emailDomains:
        savedEmailDomainsKey.length > 0
          ? savedEmailDomainsKey.split(',').map((value) => ({ value }))
          : [{ value: '' }],
      zitadelOrgId: savedZitadelOrgId,
      zitadelIdpId: savedZitadelIdpId,
      domainVerified: false,
    });
  }, [
    savedEmailDomainsKey,
    savedZitadelOrgId,
    savedZitadelIdpId,
    savedEnabled,
    savedLocalPasswordLoginEnabled,
    form,
  ]);

  if (isLoading) return <Skeleton className="h-80 w-full" />;
  if (isError) {
    return (
      <p role="alert" className="text-destructive text-sm">
        {t('sso.loadError')}
      </p>
    );
  }

  const busy =
    configure.isPending ||
    setEnabled.isPending ||
    setJit.isPending ||
    setLocalPasswordLogin.isPending;
  const mappingLocked = connection?.enabled === true;
  const idpLocked = connection?.localPasswordLoginEnabled === false;
  const hasAddedDomains =
    mappingLocked && emailDomains.length > connection.emailDomains.length;
  const updateMapping = !mappingLocked || hasAddedDomains;
  const hasIdpChanges = zitadelIdpId.trim() !== savedZitadelIdpId;

  function submit(values: SsoConnectionFormFields) {
    configure.configure({
      emailDomains: values.emailDomains.map(({ value }) => ({
        value: value.trim(),
      })),
      zitadelOrgId: values.zitadelOrgId.trim(),
      zitadelIdpId: values.zitadelIdpId.trim(),
      domainVerified: values.domainVerified,
      updateMapping,
    });
  }

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader>
          <div className="flex items-start justify-between gap-4">
            <div>
              <CardTitle>{t('sso.title')}</CardTitle>
              <CardDescription>{t('sso.description')}</CardDescription>
            </div>
            <Badge variant={connection?.enabled ? 'default' : 'secondary'}>
              {t(connectionStatusKey(connection))}
            </Badge>
          </div>
        </CardHeader>
        <CardContent>
          {mappingLocked && (
            <Alert className="mb-4">
              <InfoIcon className="h-4 w-4" />
              <AlertDescription>{t('sso.mappingLocked')}</AlertDescription>
            </Alert>
          )}
          <Form {...form}>
            <form
              className="space-y-4"
              onSubmit={(event) => void form.handleSubmit(submit)(event)}
            >
              <div className="grid gap-4 md:grid-cols-3">
                <EmailDomainsFields
                  disabled={busy}
                  lockedCount={
                    mappingLocked ? connection.emailDomains.length : 0
                  }
                  additionDisabled={mappingLocked && hasIdpChanges}
                />
                <FormField
                  control={form.control}
                  name="zitadelOrgId"
                  rules={{
                    required: t('sso.validation.zitadelOrgId.required'),
                  }}
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>{t('sso.zitadelOrgId')}</FormLabel>
                      <FormControl>
                        <Input
                          data-testid="sso-zitadel-org-id"
                          disabled={mappingLocked || busy}
                          {...field}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="zitadelIdpId"
                  rules={{
                    required: hasAddedDomains
                      ? false
                      : t('sso.validation.zitadelIdpId.required'),
                  }}
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>{t('sso.idp.zitadelIdpId')}</FormLabel>
                      <FormControl>
                        <Input
                          data-testid="sso-zitadel-idp-id"
                          disabled={busy || idpLocked || hasAddedDomains}
                          {...field}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>
              <FormField
                control={form.control}
                name="domainVerified"
                rules={{
                  required: updateMapping
                    ? t('sso.validation.domainVerified.required')
                    : false,
                }}
                render={({ field }) => (
                  <FormItem>
                    <div className="flex items-start gap-2">
                      <FormControl>
                        <Checkbox
                          data-testid="sso-domain-verified"
                          checked={field.value}
                          onCheckedChange={field.onChange}
                          disabled={!updateMapping || busy}
                        />
                      </FormControl>
                      <FormLabel className="font-normal">
                        {t('sso.domainVerified')}
                      </FormLabel>
                    </div>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <div className="flex justify-end">
                <Button
                  data-testid="sso-connection-save"
                  type="submit"
                  disabled={
                    busy ||
                    (idpLocked && !hasAddedDomains) ||
                    (updateMapping && !domainVerified)
                  }
                >
                  {t('sso.configure.save')}
                </Button>
              </div>
            </form>
          </Form>
        </CardContent>
      </Card>

      {connection && (
        <Card>
          <CardHeader>
            <CardTitle>{t('sso.access.title')}</CardTitle>
            <CardDescription>{t('sso.access.description')}</CardDescription>
          </CardHeader>
          <CardContent className="space-y-5">
            <RequireSsoControl
              orgId={orgId}
              connection={connection}
              mutation={setLocalPasswordLogin}
              disabled={busy}
            />
            <div className="flex items-center justify-between gap-4">
              <div>
                <Label htmlFor="sso-jit">{t('sso.jit.label')}</Label>
                <p className="text-muted-foreground text-sm">
                  {t('sso.jit.description')}
                </p>
              </div>
              <Switch
                id="sso-jit"
                data-testid="sso-jit"
                checked={connection.jitProvisioningEnabled}
                disabled={busy}
                onCheckedChange={(enabled) =>
                  setJit.mutate({ orgId, data: { enabled } })
                }
              />
            </div>
            <div className="flex justify-end">
              {connection.enabled ? (
                <Button
                  variant="destructive"
                  disabled={busy || !connection.localPasswordLoginEnabled}
                  title={
                    connection.localPasswordLoginEnabled
                      ? undefined
                      : t('sso.disable.requiresPasswordLogin')
                  }
                  onClick={() =>
                    setEnabled.mutate({ orgId, data: { enabled: false } })
                  }
                >
                  {t('sso.disable.button')}
                </Button>
              ) : (
                <EnableSsoDialog
                  orgId={orgId}
                  connection={connection}
                  mutation={setEnabled}
                  disabled={busy}
                />
              )}
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
