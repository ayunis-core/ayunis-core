import type { BuildVisual } from '#/directive.ts';
import { visual } from '#/nodes.ts';

export const button: BuildVisual = ({ label }) =>
  label ? [visual('visual-button', {}, label)] : [];
