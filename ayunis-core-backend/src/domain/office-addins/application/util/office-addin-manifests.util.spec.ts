import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { OFFICE_ADDIN_MANIFESTS } from './office-addin-manifests.util';

function golden(name: string): string {
  if (name === 'word-manifest.golden.xml') return WORD_MANIFEST_GOLDEN;
  return readFileSync(join(__dirname, '..', '..', 'testing', name), 'utf8');
}

// Tenants install exactly these bytes: a changed Id is a new add-in every
// tenant must redeploy, and any other change only applies with a higher
// Version. Update a golden file only together with a deliberate version bump.
describe('OFFICE_ADDIN_MANIFESTS', () => {
  it.each([
    ['outlook', 'outlook-manifest.golden.xml'],
    ['excel', 'excel-manifest.golden.xml'],
    ['word', 'word-manifest.golden.xml'],
  ] as const)('renders the deployed %s manifest unchanged', (surface, file) => {
    expect(OFFICE_ADDIN_MANIFESTS[surface]('https://app.ayunis.example/')).toBe(
      golden(file),
    );
  });

  it('keeps Word identities distinct across deployments and Office hosts', () => {
    const production = 'https://app.ayunis.example';
    const id = (manifest: string) => /<Id>([^<]+)<\/Id>/.exec(manifest)?.[1];
    const word = id(OFFICE_ADDIN_MANIFESTS.word(production));

    expect(word).toBeDefined();
    expect(id(OFFICE_ADDIN_MANIFESTS.word(`${production}/`))).toBe(word);
    expect(word).not.toBe(
      id(OFFICE_ADDIN_MANIFESTS.word('https://staging.ayunis.example')),
    );
    expect(word).not.toBe(id(OFFICE_ADDIN_MANIFESTS.excel(production)));
    expect(word).not.toBe(id(OFFICE_ADDIN_MANIFESTS.outlook(production)));
  });
});

const WORD_MANIFEST_GOLDEN = `<?xml version="1.0" encoding="UTF-8"?>
<OfficeApp xmlns="http://schemas.microsoft.com/office/appforoffice/1.1"
  xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance"
  xmlns:bt="http://schemas.microsoft.com/office/officeappbasictypes/1.0"
  xmlns:ov="http://schemas.microsoft.com/office/taskpaneappversionoverrides"
  xsi:type="TaskPaneApp">
  <Id>9735ca23-68a1-8fb8-951a-2e54c5461ce4</Id>
  <Version>1.0.0</Version>
  <ProviderName>Ayunis</ProviderName>
  <DefaultLocale>de-DE</DefaultLocale>
  <DisplayName DefaultValue="Ayunis Core für Word">
    <Override Locale="en-US" Value="Ayunis Core for Word"/>
  </DisplayName>
  <Description DefaultValue="Entwerfen und überarbeiten Sie Texte mit Ayunis Core in Word.">
    <Override Locale="en-US" Value="Draft and refine text with Ayunis Core in Word."/>
  </Description>
  <IconUrl DefaultValue="https://app.ayunis.example/word/assets/icon-64.png"/>
  <HighResolutionIconUrl DefaultValue="https://app.ayunis.example/word/assets/icon-128.png"/>
  <SupportUrl DefaultValue="https://help.ayunis.com"/>
  <AppDomains>
    <AppDomain>https://app.ayunis.example</AppDomain>
  </AppDomains>
  <Hosts>
    <Host Name="Document"/>
  </Hosts>
  <Requirements>
    <Sets>
      <Set Name="WordApi" MinVersion="1.1"/>
    </Sets>
  </Requirements>
  <DefaultSettings>
    <SourceLocation DefaultValue="https://app.ayunis.example/word/taskpane.html"/>
  </DefaultSettings>
  <Permissions>ReadWriteDocument</Permissions>
  <VersionOverrides xmlns="http://schemas.microsoft.com/office/taskpaneappversionoverrides" xsi:type="VersionOverridesV1_0">
    <Requirements>
      <bt:Sets DefaultMinVersion="1.1">
        <bt:Set Name="WordApi"/>
      </bt:Sets>
    </Requirements>
    <Hosts>
      <Host xsi:type="Document">
        <DesktopFormFactor>
          <FunctionFile resid="Commands.Url"/>
          <ExtensionPoint xsi:type="PrimaryCommandSurface">
            <OfficeTab id="TabHome">
              <Group id="Ayunis.Word.Group">
                <Label resid="Group.Label"/>
                <Icon>
                  <bt:Image size="16" resid="Icon.16"/>
                  <bt:Image size="32" resid="Icon.32"/>
                  <bt:Image size="80" resid="Icon.80"/>
                </Icon>
                <Control xsi:type="Button" id="Ayunis.Word.Open">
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
          </ExtensionPoint>
        </DesktopFormFactor>
      </Host>
    </Hosts>
    <Resources>
      <bt:Images>
        <bt:Image id="Icon.16" DefaultValue="https://app.ayunis.example/word/assets/icon-16.png"/>
        <bt:Image id="Icon.32" DefaultValue="https://app.ayunis.example/word/assets/icon-32.png"/>
        <bt:Image id="Icon.64" DefaultValue="https://app.ayunis.example/word/assets/icon-64.png"/>
        <bt:Image id="Icon.80" DefaultValue="https://app.ayunis.example/word/assets/icon-80.png"/>
        <bt:Image id="Icon.128" DefaultValue="https://app.ayunis.example/word/assets/icon-128.png"/>
      </bt:Images>
      <bt:Urls>
        <bt:Url id="Commands.Url" DefaultValue="https://app.ayunis.example/word/taskpane.html"/>
        <bt:Url id="Taskpane.Url" DefaultValue="https://app.ayunis.example/word/taskpane.html"/>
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
    </Resources>
  </VersionOverrides>
</OfficeApp>
`;
