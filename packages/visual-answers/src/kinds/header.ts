import type { PhrasingContent } from 'mdast';
import { oneOf, type Directive } from '#/directive.ts';
import type { VisualElements, VisualMarkerProps } from '#/elements.ts';
import { visual, type BlockNode, type VisualNode } from '#/nodes.ts';
import { VISUAL_ICONS, VISUAL_TONES } from '#/vocabulary.ts';

export function readMarker(
  attributes: Directive['attributes'],
): VisualMarkerProps {
  return {
    icon: oneOf(VISUAL_ICONS, attributes.icon),
    tone: oneOf(VISUAL_TONES, attributes.tone),
  };
}

export function title(label: PhrasingContent[]): VisualNode {
  return visual('visual-title', {}, label);
}

/** The top of a card or a column; nothing without a title, icon or badge. */
export function header(
  { label, attributes }: Pick<Directive, 'label' | 'attributes'>,
  badges: BlockNode[] = [],
): VisualNode[] {
  const marker = readMarker(attributes);
  const children = [...(label ? [title(label)] : []), ...badges];
  return children.length > 0 || marker.icon
    ? [visual('visual-header', marker, children)]
    : [];
}

export function body(blocks: BlockNode[]): VisualNode[] {
  return blocks.length > 0 ? [visual('visual-body', {}, blocks)] : [];
}

export function skeleton(
  shape: VisualElements['visual-skeleton']['shape'],
): VisualNode {
  return visual('visual-skeleton', { shape }, []);
}
