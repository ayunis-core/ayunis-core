import type { ReactNode } from 'react';
import type { UseFormReturn } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import type { EnvironmentManifestDto } from '@ayunis/api-client';
import { Badge } from '@ayunis/ui/components/badge';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@ayunis/ui/components/card';
import { Label } from '@ayunis/ui/components/label';
import { Switch } from '@ayunis/ui/components/switch';
import {
  type ConfirmablePluginTool,
  confirmablePluginTools,
} from '@/pages/admin-settings/environment-detail/lib/confirmable-plugin-tools';
import type { EnvironmentFormFields } from '@/pages/admin-settings/environment-detail/model/types';

interface FormProps {
  form: UseFormReturn<EnvironmentFormFields>;
}

function SwitchRow({
  id,
  label,
  description,
  checked,
  onCheckedChange,
  testId,
}: Readonly<{
  id: string;
  label: ReactNode;
  description?: ReactNode;
  checked: boolean;
  onCheckedChange: (checked: boolean) => void;
  testId: string;
}>) {
  return (
    <div className="flex items-start justify-between gap-4">
      <div className="min-w-0 space-y-1">
        <Label htmlFor={id}>{label}</Label>
        {description && (
          <div className="text-sm text-muted-foreground">{description}</div>
        )}
      </div>
      <Switch
        id={id}
        checked={checked}
        onCheckedChange={onCheckedChange}
        data-testid={testId}
      />
    </div>
  );
}

function PluginToolLabel({ tool }: Readonly<{ tool: ConfirmablePluginTool }>) {
  const { t } = useTranslation('admin-settings-environments');
  return (
    <span className="flex flex-wrap items-center gap-2">
      {tool.title && tool.title !== tool.name && <span>{tool.title}</span>}
      <span className="font-mono text-xs">{tool.name}</span>
      {!tool.available && (
        <Badge variant="outline" data-testid="environment-tool-unavailable">
          {t('confirmations.unavailable')}
        </Badge>
      )}
    </span>
  );
}

function PluginTools({
  form,
  manifest,
}: Readonly<FormProps & { manifest: EnvironmentManifestDto | null }>) {
  const { t } = useTranslation('admin-settings-environments');
  const confirmed = form.watch('confirmedPluginTools');
  const tools = confirmablePluginTools(manifest, confirmed);
  const toggle = (name: string, checked: boolean) =>
    form.setValue(
      'confirmedPluginTools',
      checked
        ? [...confirmed, name]
        : confirmed.filter((other) => other !== name),
      { shouldDirty: true },
    );

  if (tools.length === 0) {
    return (
      <p className="text-sm text-muted-foreground">
        {manifest ? t('confirmations.noTools') : t('manifest.notConnected')}
      </p>
    );
  }
  return (
    <div className="space-y-4">
      {tools.map((tool) => (
        <SwitchRow
          key={tool.name}
          id={`environment-confirm-tool-${tool.name}`}
          label={<PluginToolLabel tool={tool} />}
          description={
            tool.description && (
              <p className="line-clamp-2">{tool.description}</p>
            )
          }
          checked={confirmed.includes(tool.name)}
          onCheckedChange={(checked) => toggle(tool.name, checked)}
          testId={`environment-confirm-tool-${tool.name}`}
        />
      ))}
    </div>
  );
}

export function EnvironmentConfirmationFields({
  form,
  manifest,
}: Readonly<FormProps & { manifest: EnvironmentManifestDto | null }>) {
  const { t } = useTranslation('admin-settings-environments');
  return (
    <Card data-testid="environment-confirmations">
      <CardHeader>
        <CardTitle>{t('confirmations.title')}</CardTitle>
        <CardDescription>{t('confirmations.description')}</CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        <SwitchRow
          id="environment-confirm-file-changes"
          label={t('confirmations.fileChanges')}
          description={t('confirmations.fileChangesDescription')}
          checked={form.watch('confirmFileChanges')}
          onCheckedChange={(checked) =>
            form.setValue('confirmFileChanges', checked, { shouldDirty: true })
          }
          testId="environment-confirm-file-changes"
        />
        <SwitchRow
          id="environment-confirm-commands"
          label={t('confirmations.commands')}
          description={t('confirmations.commandsDescription')}
          checked={form.watch('confirmCommands')}
          onCheckedChange={(checked) =>
            form.setValue('confirmCommands', checked, { shouldDirty: true })
          }
          testId="environment-confirm-commands"
        />
        <div className="space-y-3">
          <Label>{t('confirmations.pluginTools')}</Label>
          <PluginTools form={form} manifest={manifest} />
        </div>
      </CardContent>
    </Card>
  );
}
