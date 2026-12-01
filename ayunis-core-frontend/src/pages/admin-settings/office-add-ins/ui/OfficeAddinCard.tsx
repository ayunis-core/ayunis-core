import { useTranslation } from 'react-i18next';
import { Download, Mail, Table2 } from 'lucide-react';
import { Button } from '@ayunis/ui/components/button';
import { Card, CardContent } from '@ayunis/ui/components/card';
import {
  Item,
  ItemContent,
  ItemDescription,
  ItemMedia,
  ItemTitle,
} from '@ayunis/ui/components/item';
import config from '@/shared/config';
import { CopyButton } from '@/shared/ui/copy-button';
import {
  officeAddinManifestUrl,
  type OfficeAddinHost,
} from '@/pages/admin-settings/office-add-ins/lib/office-addin-manifest-url';

const HOSTS = {
  excel: {
    title: 'integrations.excel.title',
    description: 'integrations.excel.description',
    filename: 'ayunis-excel-manifest.xml',
    Icon: Table2,
  },
  outlook: {
    title: 'integrations.outlook.title',
    description: 'integrations.outlook.description',
    filename: 'ayunis-outlook-manifest.xml',
    Icon: Mail,
  },
} as const;

interface OfficeAddinCardProps {
  readonly host: OfficeAddinHost;
}

export function OfficeAddinCard({ host }: OfficeAddinCardProps) {
  const { t } = useTranslation('admin-settings-integrations');
  const manifestUrl = officeAddinManifestUrl(
    host,
    config.api.baseUrl,
    window.location.origin,
  );
  const copy = HOSTS[host];
  const label = t('integrations.officeAddins.deployment.manifestUrl');

  return (
    <Card
      className="lg:flex-row lg:items-center"
      data-testid={`${host}-addin-section`}
    >
      <Item className="flex-1 px-6 py-0">
        <ItemMedia variant="icon">
          <copy.Icon />
        </ItemMedia>
        <ItemContent>
          <ItemTitle>{t(copy.title)}</ItemTitle>
          <ItemDescription className="line-clamp-none">
            {t(copy.description)}
          </ItemDescription>
        </ItemContent>
      </Item>
      <CardContent className="space-y-3 lg:w-80 lg:shrink-0">
        <div className="space-y-1">
          <p className="text-sm font-medium">{label}</p>
          <div className="flex items-center gap-2 rounded-md border bg-muted/40 px-3 py-1.5">
            <code
              className="min-w-0 flex-1 truncate text-sm"
              data-testid={`${host}-addin-manifest-url`}
            >
              {manifestUrl}
            </code>
            <CopyButton
              value={manifestUrl}
              label={label}
              testId={`${host}-addin-copy-manifest-url`}
            />
          </div>
        </div>
        <Button variant="outline" size="sm" asChild>
          <a
            href={manifestUrl}
            download={copy.filename}
            data-testid={`${host}-addin-download-manifest`}
          >
            <Download className="size-4" />
            {t('integrations.officeAddins.deployment.downloadManifest')}
          </a>
        </Button>
      </CardContent>
    </Card>
  );
}
