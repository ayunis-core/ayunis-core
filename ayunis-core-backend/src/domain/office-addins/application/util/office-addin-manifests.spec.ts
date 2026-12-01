import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { OFFICE_ADDIN_MANIFESTS } from './office-addin-manifests';

function golden(name: string): string {
  return readFileSync(join(__dirname, '..', 'testing', name), 'utf8');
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
