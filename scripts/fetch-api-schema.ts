import { readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';

interface ApiDocument {
  paths: Record<string, unknown>;
  components?: { schemas?: Record<string, unknown> };
}

function preserveOrder(
  entries: Record<string, unknown>,
  previous: Record<string, unknown> = {},
) {
  const keys = new Set([...Object.keys(previous), ...Object.keys(entries).sort()]);
  return Object.fromEntries(
    [...keys].filter((key) => Object.hasOwn(entries, key)).map((key) => [key, entries[key]]),
  );
}

const [file, documentName] = process.argv.slice(2);
if (!file || !['docs-json', 'embedded-docs-json'].includes(documentName))
  throw new Error('Provide the schema file and docs-json or embedded-docs-json.');

const base = (process.env.VITE_API_BASE_URL ?? 'http://localhost:3000/api').replace(/\/+$/, '');
const response = await fetch(`${base}/${documentName}`);
if (!response.ok) throw new Error(`Fetching the API specification returned ${response.status}`);
const document: ApiDocument = await response.json();
const previous: ApiDocument = await readFile(resolve(file), 'utf8').then(
  JSON.parse,
  (error: NodeJS.ErrnoException) => {
    if (error.code === 'ENOENT') return { paths: {} };
    throw error;
  },
);
document.paths = preserveOrder(document.paths, previous.paths);
if (document.components?.schemas) {
  document.components.schemas = preserveOrder(
    document.components.schemas,
    previous.components?.schemas,
  );
}
await writeFile(resolve(file), JSON.stringify(document, null, 2) + '\n');
