// Minimal structural hast types — kept local so we don't depend on the
// 'hast' package directly (it's only a transitive dep of react-markdown).
export interface HastText {
  type: 'text';
  value: string;
}

export interface HastElement {
  type: 'element';
  tagName: string;
  properties?: Record<string, unknown>;
  children: HastNode[];
}

export interface HastParent {
  type: string;
  children?: HastNode[];
}

export type HastNode = HastText | HastElement | HastParent;

export function isText(node: HastNode): node is HastText {
  return node.type === 'text';
}

export function isElement(node: HastNode): node is HastElement {
  return node.type === 'element';
}
