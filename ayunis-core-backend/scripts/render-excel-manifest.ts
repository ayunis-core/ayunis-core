import { writeFileSync } from 'node:fs';
import { renderExcelManifest } from 'src/domain/office-addins/application/util/render-excel-manifest';

const [baseUrl, outFile] = process.argv.slice(2);
if (!baseUrl || !outFile) {
  throw new Error('Usage: render-excel-manifest <base-url> <out-file>');
}
writeFileSync(outFile, renderExcelManifest(baseUrl));
