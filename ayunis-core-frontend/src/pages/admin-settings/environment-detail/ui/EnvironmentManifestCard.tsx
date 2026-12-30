import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Info, TriangleAlert } from 'lucide-react';
import type {
  EnvironmentInvalidItemDto,
  EnvironmentManifestDto,
  EnvironmentResponseDto,
  EnvironmentWarningDto,
} from '@ayunis/api-client';
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from '@ayunis/ui/components/accordion';
import {
  Alert,
  AlertDescription,
  AlertTitle,
} from '@ayunis/ui/components/alert';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@ayunis/ui/components/card';

interface ManifestProps {
  manifest: EnvironmentManifestDto;
}

function Section({
  title,
  testId,
  children,
}: Readonly<{ title: string; testId: string; children: ReactNode }>) {
  return (
    <section className="space-y-2" data-testid={testId}>
      <h3 className="text-sm font-medium">{title}</h3>
      {children}
    </section>
  );
}

interface NamedItem {
  name: string;
  label?: string;
  description?: string;
}

function ItemName({ item }: Readonly<{ item: NamedItem }>) {
  if (!item.label || item.label === item.name) {
    return <span className="font-mono">{item.name}</span>;
  }
  return (
    <span>
      <span className="font-medium">{item.label}</span>{' '}
      <span className="font-mono text-xs text-muted-foreground">
        {item.name}
      </span>
    </span>
  );
}

function NamedList({
  items,
  empty,
}: Readonly<{ items: NamedItem[]; empty: string }>) {
  if (items.length === 0) {
    return <p className="text-sm text-muted-foreground">{empty}</p>;
  }
  return (
    <Accordion type="multiple" variant="outline">
      {items.map((item) =>
        item.description ? (
          <AccordionItem key={item.name} value={item.name}>
            <AccordionTrigger>
              <ItemName item={item} />
            </AccordionTrigger>
            <AccordionContent>
              <p className="text-muted-foreground">{item.description}</p>
            </AccordionContent>
          </AccordionItem>
        ) : (
          <div
            key={item.name}
            className="border-b px-4 py-4 text-sm font-medium last:border-b-0"
          >
            <ItemName item={item} />
          </div>
        ),
      )}
    </Accordion>
  );
}

function Instructions({
  instructions,
}: Readonly<{ instructions: string | null }>) {
  const { t } = useTranslation('admin-settings-environments');
  if (!instructions) {
    return (
      <p className="text-sm text-muted-foreground">
        {t('manifest.noInstructions')}
      </p>
    );
  }
  return (
    <Accordion type="single" collapsible variant="outline">
      <AccordionItem value="agents-md">
        <AccordionTrigger data-testid="environment-agents-md-toggle">
          <span className="font-mono">AGENTS.md</span>
        </AccordionTrigger>
        <AccordionContent>
          <pre className="max-h-80 overflow-auto rounded-md bg-muted p-3 text-xs whitespace-pre-wrap">
            {instructions}
          </pre>
        </AccordionContent>
      </AccordionItem>
    </Accordion>
  );
}

function Capabilities({ manifest }: Readonly<ManifestProps>) {
  const { t } = useTranslation('admin-settings-environments');
  const { files, shell } = manifest.capabilities;
  return (
    <Section
      title={t('manifest.capabilities')}
      testId="environment-capabilities"
    >
      <ul className="space-y-1 text-sm">
        <li data-files={files}>
          {files === 'read-write'
            ? t('manifest.filesReadWrite')
            : t('manifest.filesReadOnly')}
        </li>
        <li data-shell={shell}>
          {shell ? t('manifest.shellOn') : t('manifest.shellOff')}
        </li>
      </ul>
      {shell && (
        <Alert variant="warning">
          <TriangleAlert />
          <AlertDescription>{t('manifest.shellWarning')}</AlertDescription>
        </Alert>
      )}
    </Section>
  );
}

function InvalidItems({
  items,
}: Readonly<{ items: EnvironmentInvalidItemDto[] }>) {
  const { t } = useTranslation('admin-settings-environments');
  if (items.length === 0) return null;
  return (
    <Alert variant="warning" data-testid="environment-invalid-items">
      <TriangleAlert />
      <AlertTitle>{t('manifest.invalidTitle')}</AlertTitle>
      <AlertDescription>
        <ul className="space-y-1">
          {items.map((item) => (
            <li key={`${item.kind}:${item.path}:${item.reason}`}>
              {t(
                item.kind === 'plugin'
                  ? 'manifest.invalidPlugin'
                  : 'manifest.invalidSkill',
                { name: item.name ?? item.path, reason: item.reason },
              )}
            </li>
          ))}
        </ul>
      </AlertDescription>
    </Alert>
  );
}

function Warnings({ items }: Readonly<{ items: EnvironmentWarningDto[] }>) {
  const { t } = useTranslation('admin-settings-environments');
  if (items.length === 0) return null;
  return (
    <Alert data-testid="environment-warnings">
      <Info />
      <AlertTitle>{t('manifest.warningsTitle')}</AlertTitle>
      <AlertDescription>
        <ul className="space-y-1">
          {items.map((item) => (
            <li key={`${item.path}:${item.message}`}>
              {t('manifest.warning', {
                name: item.name ?? item.path,
                message: item.message,
              })}
            </li>
          ))}
        </ul>
      </AlertDescription>
    </Alert>
  );
}

function Manifest({ manifest }: Readonly<ManifestProps>) {
  const { t } = useTranslation('admin-settings-environments');
  return (
    <CardContent className="space-y-6">
      <InvalidItems items={manifest.invalidItems} />
      <Warnings items={manifest.warnings} />
      <Capabilities manifest={manifest} />
      <Section title={t('manifest.tools')} testId="environment-tools">
        <NamedList
          items={manifest.tools.map((tool) => ({
            name: tool.name,
            label: tool.title ?? tool.name,
            description: tool.description,
          }))}
          empty={t('manifest.noTools')}
        />
      </Section>
      <Section title={t('manifest.skills')} testId="environment-skills">
        <NamedList items={manifest.skills} empty={t('manifest.noSkills')} />
      </Section>
      <Section
        title={t('manifest.instructions')}
        testId="environment-agents-md"
      >
        <Instructions instructions={manifest.instructions} />
      </Section>
    </CardContent>
  );
}

export function EnvironmentManifestCard({
  environment,
}: Readonly<{ environment: EnvironmentResponseDto }>) {
  const { t } = useTranslation('admin-settings-environments');
  return (
    <Card data-testid="environment-manifest">
      <CardHeader>
        <CardTitle>{t('manifest.title')}</CardTitle>
        <CardDescription>
          {environment.manifest
            ? t('manifest.description')
            : t('manifest.notConnected')}
        </CardDescription>
      </CardHeader>
      {environment.manifest && <Manifest manifest={environment.manifest} />}
    </Card>
  );
}
