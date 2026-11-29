import { SURFACE_REGISTRY } from 'src/config/surface-registry';
import { excelAddinId } from './excel-addin-id';
import {
  escapeXmlAttribute,
  indent,
  withoutTrailingSlashes,
} from './manifest-xml';

export const EXCEL_MANIFEST_VERSION = '1.0.1';
const EXCEL_API_MIN_VERSION = '1.2';

const ICON_SIZES = [16, 32, 64, 80, 128];

interface AddinUrls {
  readonly appDomain: string;
  icon(size: number): string;
  readonly taskpane: string;
}

export function renderExcelManifest(frontendBaseUrl: string): string {
  const baseUrl = withoutTrailingSlashes(frontendBaseUrl);
  const urls = addinUrls(baseUrl);
  return `<?xml version="1.0" encoding="UTF-8"?>
<OfficeApp xmlns="http://schemas.microsoft.com/office/appforoffice/1.1"
  xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance"
  xmlns:bt="http://schemas.microsoft.com/office/officeappbasictypes/1.0"
  xmlns:ov="http://schemas.microsoft.com/office/taskpaneappversionoverrides"
  xsi:type="TaskPaneApp">
  <Id>${excelAddinId(baseUrl)}</Id>
  <Version>${EXCEL_MANIFEST_VERSION}</Version>
  <ProviderName>Ayunis</ProviderName>
  <DefaultLocale>de-DE</DefaultLocale>
  <DisplayName DefaultValue="Ayunis Core für Excel">
    <Override Locale="en-US" Value="Ayunis Core for Excel"/>
  </DisplayName>
  <Description DefaultValue="Ihr KI-Assistent Ayunis Core direkt in Excel.">
    <Override Locale="en-US" Value="Your Ayunis Core AI assistant, right inside Excel."/>
  </Description>
  <IconUrl DefaultValue="${urls.icon(64)}"/>
  <HighResolutionIconUrl DefaultValue="${urls.icon(128)}"/>
  <SupportUrl DefaultValue="https://help.ayunis.com"/>
${indent(baseSettings(urls), 2)}
${indent(versionOverrides(urls), 2)}
</OfficeApp>
`;
}

function baseSettings(urls: AddinUrls): string {
  return `<AppDomains>
  <AppDomain>${urls.appDomain}</AppDomain>
</AppDomains>
<Hosts>
  <Host Name="Workbook"/>
</Hosts>
<Requirements>
  <Sets>
    <Set Name="ExcelApi" MinVersion="${EXCEL_API_MIN_VERSION}"/>
  </Sets>
</Requirements>
<DefaultSettings>
  <SourceLocation DefaultValue="${urls.taskpane}"/>
</DefaultSettings>
<Permissions>ReadWriteDocument</Permissions>`;
}

function versionOverrides(urls: AddinUrls): string {
  return `<VersionOverrides xmlns="http://schemas.microsoft.com/office/taskpaneappversionoverrides" xsi:type="VersionOverridesV1_0">
  <Requirements>
    <bt:Sets DefaultMinVersion="${EXCEL_API_MIN_VERSION}">
      <bt:Set Name="ExcelApi"/>
    </bt:Sets>
  </Requirements>
  <Hosts>
    <Host xsi:type="Workbook">
      <DesktopFormFactor>
        <FunctionFile resid="Commands.Url"/>
${indent(command(), 8)}
      </DesktopFormFactor>
    </Host>
  </Hosts>
${indent(resources(urls), 2)}
</VersionOverrides>`;
}

function command(): string {
  return `<ExtensionPoint xsi:type="PrimaryCommandSurface">
  <OfficeTab id="TabHome">
    <Group id="Ayunis.Excel.Group">
      <Label resid="Group.Label"/>
      <Icon>
        <bt:Image size="16" resid="Icon.16"/>
        <bt:Image size="32" resid="Icon.32"/>
        <bt:Image size="80" resid="Icon.80"/>
      </Icon>
      <Control xsi:type="Button" id="Ayunis.Excel.Open">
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

function addinUrls(baseUrl: string): AddinUrls {
  const { staticPrefix, manifest } = SURFACE_REGISTRY.excel;
  const appDomain = escapeXmlAttribute(baseUrl);
  const addinBaseUrl = `${appDomain}${staticPrefix}`;
  return {
    appDomain,
    icon: (size) => `${addinBaseUrl}/assets/icon-${size}.png`,
    taskpane: `${addinBaseUrl}/${manifest.taskPane}`,
  };
}
