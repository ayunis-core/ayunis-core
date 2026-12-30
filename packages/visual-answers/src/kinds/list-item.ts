import type { ListItem, PhrasingContent } from 'mdast';
import type { BuildContext } from '#/directive.ts';
import type { VisualMarkerProps } from '#/elements.ts';
import { paragraph, visual, type BlockNode, type VisualNode } from '#/nodes.ts';
import type { ListMarker } from '#/vocabulary.ts';
import { readMarker } from './header.ts';

interface ListItemOptions {
  readonly marker?: ListMarker;
  readonly number?: number;
  readonly render: BuildContext['render'];
}

/**
 * One entry of a list: `{icon=file-text} Woche 1: **Title** text`, each part
 * optional. The bold start is the title; with label markers, what stands
 * before it is the label.
 */
export function listItem(
  item: ListItem,
  { marker, number, render }: ListItemOptions,
): VisualNode {
  const [first, ...rest] = item.children;
  const lead = first?.type === 'paragraph' ? first.children : [];
  const { props, inline } = takeAttributes(lead);
  const { label, title, text } = splitLead(inline, marker === 'label');
  const blocks: BlockNode[] = [
    ...(text.length > 0 ? [paragraph(text)] : []),
    ...(first && first.type !== 'paragraph' ? item.children : rest),
  ];
  const marks = { ...itemMarker(props, marker), number };
  const labels = label ? [visual('visual-item-label', {}, label)] : [];
  // A label is the item's marker, unless an icon already is.
  const [before, above] = marks.icon ? [[], labels] : [labels, []];
  const content = [
    ...above,
    ...(title ? [visual('visual-item-title', {}, title)] : []),
    ...(blocks.length > 0
      ? [visual('visual-item-text', {}, render(blocks))]
      : []),
  ];
  return visual('visual-item', marks, [
    ...before,
    visual('visual-item-content', {}, content),
  ]);
}

function itemMarker(
  props: VisualMarkerProps,
  marker: ListMarker | undefined,
): VisualMarkerProps {
  // An icon list keeps its column of icons where one is missing or unknown.
  return marker === 'icon' ? { ...props, icon: props.icon ?? 'info' } : props;
}

const ATTRIBUTES = /\{((?:icon|tone)=[^{}]*)\}/;
const ATTRIBUTE = /(icon|tone)=["']?([\w-]*)/g;

function takeAttributes(nodes: readonly PhrasingContent[]) {
  let props: VisualMarkerProps = {};
  const inline = nodes.flatMap((node): PhrasingContent[] => {
    const attributes =
      node.type === 'text' ? ATTRIBUTES.exec(node.value)?.[1] : undefined;
    if (node.type !== 'text' || attributes === undefined) return [node];
    props = readMarker(
      Object.fromEntries(
        Array.from(attributes.matchAll(ATTRIBUTE), ([, name, value]) => [
          name,
          value,
        ]),
      ),
    );
    const value = node.value.replace(ATTRIBUTES, '').trimStart();
    return value ? [{ ...node, value }] : [];
  });
  return { props, inline };
}

interface Lead {
  readonly label?: PhrasingContent[];
  readonly title?: PhrasingContent[];
  readonly text: PhrasingContent[];
}

function splitLead(nodes: PhrasingContent[], labelled: boolean): Lead {
  if (!labelled) return splitTitle(nodes);
  const bold = nodes.findIndex((node) => node.type === 'strong');
  if (bold > 0) {
    const label = trimEnd(nodes.slice(0, bold));
    return { label, ...splitTitle(nodes.slice(bold)) };
  }
  const { title: label, text } = splitTitle(nodes);
  return label ? { label, ...splitTitle(text) } : splitLabelText(nodes);
}

function splitTitle(nodes: PhrasingContent[]): Lead {
  const [first, ...rest] = nodes;
  return first?.type === 'strong'
    ? { title: trimEnd(first.children), text: trimStart(rest) }
    : { text: nodes };
}

/** "Woche 1: text" without a bold title. */
function splitLabelText(nodes: PhrasingContent[]): Lead {
  const [first, ...rest] = nodes;
  if (first?.type !== 'text') return { text: nodes };
  const separator = first.value.search(/:\s/);
  if (separator < 1) return { text: nodes };
  return {
    label: [{ ...first, value: first.value.slice(0, separator) }],
    text: trimStart([
      { ...first, value: first.value.slice(separator) },
      ...rest,
    ]),
  };
}

/** Drops the separator after a title or a label: "**Title**: text". */
function trimStart(nodes: PhrasingContent[]): PhrasingContent[] {
  const [first, ...rest] = nodes;
  if (first?.type === 'break') return trimStart(rest);
  if (first?.type !== 'text') return nodes;
  const value = first.value.trimStart().replace(/^[:–—-](?=\s|$)/, '');
  const text = value.trimStart();
  return text ? [{ ...first, value: text }, ...rest] : trimStart(rest);
}

function trimEnd(nodes: PhrasingContent[]): PhrasingContent[] {
  const last = nodes.at(-1);
  if (last?.type !== 'text') return nodes;
  const text = last.value
    .trimEnd()
    .replace(/[:–—]$/, '')
    .trimEnd();
  const kept = nodes.slice(0, -1);
  return text ? [...kept, { ...last, value: text }] : kept;
}
