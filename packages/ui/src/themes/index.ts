import {
  THEME_API_VERSION,
  type ThemePack,
  type ThemePackManifest,
} from './types';
import pro from './pro';

export { THEME_API_VERSION } from './types';
export type { ThemePack, ThemePackLocale, ThemePackManifest } from './types';

// To add a pack: create `themes/<id>/` with an index.ts (manifest, CSS import)
// and a theme.css scoped to `.theme-<id>`, then list it here. See README.md.
const MANIFESTS: readonly ThemePackManifest[] = [pro];

/** The packs that match the current theme contract, in display order. */
export const themePacks: readonly ThemePack[] = MANIFESTS.filter(
  (manifest) => manifest.apiVersion === THEME_API_VERSION,
).map((manifest) => ({ ...manifest, className: `theme-${manifest.id}` }));

export function findThemePack(id: string): ThemePack | undefined {
  return themePacks.find((pack) => pack.id === id);
}
