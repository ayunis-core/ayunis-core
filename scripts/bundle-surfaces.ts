import { cpSync, mkdirSync, readdirSync, rmSync } from 'node:fs';
import { join, resolve } from 'node:path';

const workspace = resolve(import.meta.dirname, '..');
const embeddedDist = join(workspace, 'embedded-apps/dist');
const output = join(workspace, 'ayunis-core-backend/frontend');
rmSync(output, { recursive: true, force: true });
mkdirSync(output, { recursive: true });
cpSync(join(workspace, 'ayunis-core-frontend/dist'), join(output, 'web'), { recursive: true });
for (const entry of readdirSync(embeddedDist, { withFileTypes: true })) {
  if (entry.isDirectory()) cpSync(join(embeddedDist, entry.name), join(output, entry.name), { recursive: true });
}
