import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import type {
  EnvironmentConfirmationsDto,
  EnvironmentManifestDto,
  EnvironmentResponseDto,
} from '@ayunis/api-client';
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
import { useUpdateEnvironmentSettings } from '@/pages/admin-settings/environment-detail/api/useUpdateEnvironmentSettings';
import {
  type ConfirmablePluginTool,
  confirmablePluginTools,
} from '@/pages/admin-settings/environment-detail/lib/confirmable-plugin-tools';

function SwitchRow({
  id,
  label,
  description,
  checked,
  onCheckedChange,
  disabled,
  testId,
}: Readonly<{
  id: string;
  label: ReactNode;
  description?: ReactNode;
  checked: boolean;
  onCheckedChange: (checked: boolean) => void;
  disabled: boolean;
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
        disabled={disabled}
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
  manifest,
  confirmed,
  onChange,
  disabled,
}: Readonly<{
  manifest: EnvironmentManifestDto | null;
  confirmed: string[];
  onChange: (pluginTools: string[]) => void;
  disabled: boolean;
}>) {
  const { t } = useTranslation('admin-settings-environments');
  const tools = confirmablePluginTools(manifest, confirmed);
  const toggle = (name: string, checked: boolean) =>
    onChange(
      checked
        ? [...confirmed, name]
        : confirmed.filter((other) => other !== name),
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
          disabled={disabled}
          testId={`environment-confirm-tool-${tool.name}`}
        />
      ))}
    </div>
  );
}

export function EnvironmentConfirmationFields({
  environment,
}: Readonly<{ environment: EnvironmentResponseDto }>) {
  const { t } = useTranslation('admin-settings-environments');
  const { updateSettings, pending, isUpdating } = useUpdateEnvironmentSettings(
    environment.id,
  );
  const confirmations = pending?.confirmations ?? environment.confirmations;
  const save = (change: Partial<EnvironmentConfirmationsDto>) =>
    updateSettings({ confirmations: { ...confirmations, ...change } });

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
          checked={confirmations.fileChanges}
          onCheckedChange={(fileChanges) => save({ fileChanges })}
          disabled={isUpdating}
          testId="environment-confirm-file-changes"
        />
        <SwitchRow
          id="environment-confirm-commands"
          label={t('confirmations.commands')}
          description={t('confirmations.commandsDescription')}
          checked={confirmations.commands}
          onCheckedChange={(commands) => save({ commands })}
          disabled={isUpdating}
          testId="environment-confirm-commands"
        />
        <div className="space-y-3">
          <Label>{t('confirmations.pluginTools')}</Label>
          <PluginTools
            manifest={environment.manifest}
            confirmed={confirmations.pluginTools}
            onChange={(pluginTools) => save({ pluginTools })}
            disabled={isUpdating}
          />
        </div>
      </CardContent>
    </Card>
  );
}
