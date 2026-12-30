import type { BuildVisual } from '#/directive.ts';
import { visual } from '#/nodes.ts';

export const progress: BuildVisual = ({ label, attributes }) => {
  const percent = readPercent(attributes.value);
  return label || percent !== undefined
    ? [visual('visual-progress', { percent }, label ?? [])]
    : [];
};

function readPercent(value: string | null | undefined): number | undefined {
  const digits = /^(\d{1,3})%?$/.exec(value ?? '')?.[1];
  const percent = Number(digits);
  return digits && percent <= 100 ? percent : undefined;
}
