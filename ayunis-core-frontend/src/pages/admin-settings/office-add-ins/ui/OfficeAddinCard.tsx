import { useTranslation } from 'react-i18next';
import { Download, FileText, Mail, Table2 } from 'lucide-react';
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
  word: {
    title: 'integrations.word.title',
    description: 'integrations.word.description',
    filename: 'ayunis-word-manifest.xml',
    Icon: FileText,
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
  const downloadLabel = t(
    'integrations.officeAddins.deployment.downloadManifest',
  );

  return (
    <Card data-testid={`${host}-addin-section`}>
      <Item className="px-6 py-0">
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
      <CardContent className="space-y-3">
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
            <Button variant="ghost" size="icon-sm" asChild>
              <a
                href={manifestUrl}
                download={copy.filename}
                aria-label={downloadLabel}
                title={downloadLabel}
                data-testid={`${host}-addin-download-manifest`}
              >
                <Download />
              </a>
            </Button>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
