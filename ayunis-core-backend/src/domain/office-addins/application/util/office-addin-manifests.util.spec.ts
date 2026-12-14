import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { OFFICE_ADDIN_MANIFESTS } from './office-addin-manifests.util';

function golden(name: string): string {
  return readFileSync(join(__dirname, '..', '..', 'testing', name), 'utf8');
}

// Tenants install exactly these bytes: a changed Id is a new add-in every
// tenant must redeploy, and any other change only applies with a higher
// Version. Update a golden file only together with a deliberate version bump.
describe('OFFICE_ADDIN_MANIFESTS', () => {
  it.each([
    ['outlook', 'outlook-manifest.golden.xml'],
    ['excel', 'excel-manifest.golden.xml'],
  ] as const)('renders the deployed %s manifest unchanged', (surface, file) => {
    expect(OFFICE_ADDIN_MANIFESTS[surface]('https://app.ayunis.example/')).toBe(
      golden(file),
    );
  });
});
