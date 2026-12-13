import {
  SURFACE_REGISTRY,
  type ManifestSurfaceId,
} from 'src/config/surface-registry';
import { deploymentAddinId } from './deployment-addin-id.util';
import {
  escapeXmlAttribute,
  indent,
  withoutTrailingSlashes,
} from './manifest-xml.util';

export interface LocalizedText {
  readonly 'de-DE': string;
  readonly 'en-US': string;
}

export interface TaskPaneHost {
  readonly surface: ManifestSurfaceId;
  /** Part of the ribbon ids, which must stay stable across versions. */
  readonly name: string;
  readonly displayName: LocalizedText;
  readonly description: LocalizedText;
  /** Grant the least access the host's client tools need. */
  readonly permissions:
    | 'Restricted'
    | 'ReadDocument'
    | 'ReadAllDocument'
    | 'WriteDocument'
    | 'ReadWriteDocument';
  /** Never change it: a new Id is a new add-in every tenant must redeploy. */
  readonly addinIdNamespace: string;
  /** Microsoft 365 only applies a higher version: bump on every change. */
  readonly version: string;
  readonly officeHost: string;
  readonly requirementSet: {
    readonly name: string;
    readonly minVersion: string;
  };
}

const ICON_SIZES = [16, 32, 64, 80, 128];

interface AddinUrls {
  readonly appDomain: string;
  icon(size: number): string;
  readonly taskpane: string;
}

export function renderTaskPaneManifest(
  host: TaskPaneHost,
  frontendBaseUrl: string,
): string {
  const baseUrl = withoutTrailingSlashes(frontendBaseUrl);
  const urls = addinUrls(host, baseUrl);
  return `<?xml version="1.0" encoding="UTF-8"?>
<OfficeApp xmlns="http://schemas.microsoft.com/office/appforoffice/1.1"
  xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance"
  xmlns:bt="http://schemas.microsoft.com/office/officeappbasictypes/1.0"
  xmlns:ov="http://schemas.microsoft.com/office/taskpaneappversionoverrides"
  xsi:type="TaskPaneApp">
  <Id>${deploymentAddinId(host.addinIdNamespace, baseUrl)}</Id>
  <Version>${host.version}</Version>
  <ProviderName>Ayunis</ProviderName>
  <DefaultLocale>de-DE</DefaultLocale>
${indent(localized('DisplayName', host.displayName), 2)}
${indent(localized('Description', host.description), 2)}
  <IconUrl DefaultValue="${urls.icon(64)}"/>
  <HighResolutionIconUrl DefaultValue="${urls.icon(128)}"/>
  <SupportUrl DefaultValue="https://help.ayunis.com"/>
${indent(baseSettings(host, urls), 2)}
${indent(versionOverrides(host, urls), 2)}
</OfficeApp>
`;
}

function baseSettings(host: TaskPaneHost, urls: AddinUrls): string {
  const { requirementSet } = host;
  return `<AppDomains>
  <AppDomain>${urls.appDomain}</AppDomain>
</AppDomains>
<Hosts>
  <Host Name="${host.officeHost}"/>
</Hosts>
<Requirements>
  <Sets>
    <Set Name="${requirementSet.name}" MinVersion="${requirementSet.minVersion}"/>
  </Sets>
</Requirements>
<DefaultSettings>
  <SourceLocation DefaultValue="${urls.taskpane}"/>
</DefaultSettings>
<Permissions>${host.permissions}</Permissions>`;
}

function localized(element: string, text: LocalizedText): string {
  return `<${element} DefaultValue="${escapeXmlAttribute(text['de-DE'])}">
  <Override Locale="en-US" Value="${escapeXmlAttribute(text['en-US'])}"/>
</${element}>`;
}

function versionOverrides(host: TaskPaneHost, urls: AddinUrls): string {
  const { requirementSet } = host;
  return `<VersionOverrides xmlns="http://schemas.microsoft.com/office/taskpaneappversionoverrides" xsi:type="VersionOverridesV1_0">
  <Requirements>
    <bt:Sets DefaultMinVersion="${requirementSet.minVersion}">
      <bt:Set Name="${requirementSet.name}"/>
    </bt:Sets>
  </Requirements>
  <Hosts>
    <Host xsi:type="${host.officeHost}">
      <DesktopFormFactor>
        <FunctionFile resid="Commands.Url"/>
${indent(command(host), 8)}
      </DesktopFormFactor>
    </Host>
  </Hosts>
${indent(resources(urls), 2)}
</VersionOverrides>`;
}

function command(host: TaskPaneHost): string {
  return `<ExtensionPoint xsi:type="PrimaryCommandSurface">
  <OfficeTab id="TabHome">
    <Group id="Ayunis.${host.name}.Group">
      <Label resid="Group.Label"/>
      <Icon>
        <bt:Image size="16" resid="Icon.16"/>
        <bt:Image size="32" resid="Icon.32"/>
        <bt:Image size="80" resid="Icon.80"/>
      </Icon>
      <Control xsi:type="Button" id="Ayunis.${host.name}.Open">
        <Label resid="Button.Label"/>
        <Supertip>
          <Title resid="Button.Title"/>
          <Description resid="Button.Description"/>
        </Supertip>
        <Icon>
          <bt:Image size="16" resid="Icon.16"/>
          <bt:Image size="32" resid="Icon.32"/>
          <bt:Image size="80" resid="Icon.80"/>
        </Icon>
        <Action xsi:type="ShowTaskpane">
          <TaskpaneId>Office.AutoShowTaskpaneWithDocument</TaskpaneId>
          <SourceLocation resid="Taskpane.Url"/>
        </Action>
      </Control>
    </Group>
  </OfficeTab>
</ExtensionPoint>`;
}

function resources(urls: AddinUrls): string {
  const images = ICON_SIZES.map(
    (size) => `<bt:Image id="Icon.${size}" DefaultValue="${urls.icon(size)}"/>`,
  ).join('\n');
  return `<Resources>
  <bt:Images>
${indent(images, 4)}
  </bt:Images>
  <bt:Urls>
    <bt:Url id="Commands.Url" DefaultValue="${urls.taskpane}"/>
    <bt:Url id="Taskpane.Url" DefaultValue="${urls.taskpane}"/>
  </bt:Urls>
  <bt:ShortStrings>
    <bt:String id="Group.Label" DefaultValue="Ayunis Core"/>
    <bt:String id="Button.Label" DefaultValue="Ayunis Core"/>
    <bt:String id="Button.Title" DefaultValue="Ayunis Core öffnen">
      <bt:Override Locale="en-US" Value="Open Ayunis Core"/>
    </bt:String>
  </bt:ShortStrings>
  <bt:LongStrings>
    <bt:String id="Button.Description" DefaultValue="Öffnet Ayunis Core im Seitenbereich.">
      <bt:Override Locale="en-US" Value="Opens Ayunis Core in the side pane."/>
    </bt:String>
  </bt:LongStrings>
</Resources>`;
}

function addinUrls(host: TaskPaneHost, baseUrl: string): AddinUrls {
  const { staticPrefix, manifest } = SURFACE_REGISTRY[host.surface];
  const appDomain = escapeXmlAttribute(baseUrl);
  const addinBaseUrl = `${appDomain}${staticPrefix}`;
  return {
    appDomain,
    icon: (size) => `${addinBaseUrl}/assets/icon-${size}.png`,
    taskpane: `${addinBaseUrl}/${manifest.taskPane}`,
  };
}
