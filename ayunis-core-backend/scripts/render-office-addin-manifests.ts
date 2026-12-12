import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { OFFICE_ADDIN_MANIFESTS } from 'src/integrations/office-addins/application/util/office-addin-manifests';

// Writes every registered Office add-in manifest as <surface>.xml so CI
// validates each host without starting the backend or listing them itself.
const [baseUrl, outDir] = process.argv.slice(2);
if (!baseUrl || !outDir) {
  throw new Error('Usage: render-office-addin-manifests <base-url> <out-dir>');
}
mkdirSync(outDir, { recursive: true });
for (const [surface, render] of Object.entries(OFFICE_ADDIN_MANIFESTS)) {
  writeFileSync(join(outDir, `${surface}.xml`), render(baseUrl));
}
