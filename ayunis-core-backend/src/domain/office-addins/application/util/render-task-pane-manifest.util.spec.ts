import { OFFICE_ADDIN_MANIFESTS } from './office-addin-manifests.util';
import { renderOutlookManifest } from './render-outlook-manifest.util';

const renderExcelManifest = OFFICE_ADDIN_MANIFESTS.excel;

function addinId(manifest: string): string | undefined {
  return /<Id>([^<]+)<\/Id>/.exec(manifest)?.[1];
}

function urls(manifest: string): string[] {
  return [...manifest.matchAll(/DefaultValue="(https?:[^"]+)"/g)].map(
    ([, url]) => url,
  );
}

describe('renderTaskPaneManifest for Excel', () => {
  it('keeps the Excel add-in id stable and distinct from Outlook', () => {
    const excel = renderExcelManifest('https://app.ayunis.example');
    const outlook = renderOutlookManifest('https://app.ayunis.example');

    expect(addinId(excel)).toBe('a0644ad2-616b-82a4-a8f9-9a7ab4313256');
    expect(addinId(excel)).not.toBe(addinId(outlook));
  });

  it('registers an Excel workbook task pane with read-write access', () => {
    const manifest = renderExcelManifest('https://app.ayunis.example');

    expect(manifest).toContain('xsi:type="TaskPaneApp"');
    expect(manifest).toContain('<Host Name="Workbook"/>');
    expect(manifest).toContain('<Host xsi:type="Workbook">');
    expect(manifest).toContain('<Set Name="ExcelApi" MinVersion="1.2"/>');
    expect(manifest).toContain('<bt:Sets DefaultMinVersion="1.2">');
    expect(manifest).toContain('<Permissions>ReadWriteDocument</Permissions>');
    expect(manifest).toContain('xsi:type="PrimaryCommandSurface"');
    expect(manifest).toContain('xsi:type="ShowTaskpane"');
  });

  it('points every deployment asset at the existing Excel build', () => {
    const manifest = renderExcelManifest('https://app.ayunis.example/');
    const deploymentUrls = urls(manifest).filter(
      (url) => url !== 'https://help.ayunis.com',
    );

    expect(deploymentUrls.length).toBeGreaterThan(0);
    for (const url of deploymentUrls) {
      expect(url).toMatch(/^https:\/\/app\.ayunis\.example\/excel\/[^/]/);
    }
    expect(manifest).toContain(
      'DefaultValue="https://app.ayunis.example/excel/taskpane.html"',
    );
  });

  it('names the add-in for Excel while keeping the ribbon product name', () => {
    const manifest = renderExcelManifest('https://app.ayunis.example');

    expect(manifest).toContain(
      '<DisplayName DefaultValue="Ayunis Core für Excel">\n    <Override Locale="en-US" Value="Ayunis Core for Excel"/>',
    );
    expect(manifest).toContain(
      '<bt:String id="Group.Label" DefaultValue="Ayunis Core"/>',
    );
    expect(manifest).toContain(
      '<bt:String id="Button.Label" DefaultValue="Ayunis Core"/>',
    );
  });
});
