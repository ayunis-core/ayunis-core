import { cpSync, mkdirSync, readdirSync, rmSync } from "node:fs";
import { join, resolve } from "node:path";

const workspace = resolve(import.meta.dirname, "../../../..");
const appsPath = join(workspace, "apps");
const outputPath = join(workspace, "ayunis-core-backend", "frontend");
const webDist = join(workspace, "ayunis-core-frontend", "dist");
// Not a surface: the environment runner ships as its own image. The root
// build:surfaces script leaves it out too.
const notSurfaces = new Set(["environment-runner"]);
const apps = readdirSync(appsPath, { withFileTypes: true })
  .filter((entry) => entry.isDirectory() && !notSurfaces.has(entry.name))
  .map((entry) => entry.name);

rmSync(outputPath, { recursive: true, force: true });
mkdirSync(outputPath, { recursive: true });
cpSync(webDist, join(outputPath, "web"), { recursive: true });
for (const app of apps) {
  cpSync(join(appsPath, app, "dist"), join(outputPath, app), { recursive: true });
}
