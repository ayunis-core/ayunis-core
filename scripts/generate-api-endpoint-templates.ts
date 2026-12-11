import { readFileSync, writeFileSync } from 'node:fs';

const [schemaFile, outputFile] = process.argv.slice(2);
if (!schemaFile || !outputFile) throw new Error('Provide schema and output files.');
const schema: { paths: Record<string, unknown> } = JSON.parse(readFileSync(schemaFile, 'utf8'));
writeFileSync(outputFile, JSON.stringify(Object.keys(schema.paths).sort(), null, 2) + '\n');
