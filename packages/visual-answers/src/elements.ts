import type { ListLayout, VisualIcon, VisualTone } from '#/vocabulary.ts';

export interface VisualFrameProps {
  /** The answer is still writing this visual. */
  readonly pending?: boolean;
}

export interface VisualMarkerProps {
  readonly icon?: VisualIcon;
  readonly tone?: VisualTone;
}

/**
 * The elements the remark plugin turns visuals into, with their props. A
 * renderer supplies one component per element; their children are ordinary
 * Markdown, so plugins that work on text reach every title and label.
 */
export interface VisualElements {
  'visual-card': VisualFrameProps;
  'visual-columns': VisualFrameProps & { readonly count: number };
  'visual-column': object;
  'visual-list': VisualFrameProps;
  /** The icon, title and leading badges on top of a card or a column. */
  'visual-header': VisualMarkerProps;
  'visual-title': object;
  /** Markdown between a visual's own parts. */
  'visual-body': object;
  'visual-items': { readonly layout: ListLayout; readonly ordered?: boolean };
  'visual-item': VisualMarkerProps & { readonly number?: number };
  'visual-item-label': object;
  /** Everything of an item beside its marker. */
  'visual-item-content': object;
  'visual-item-title': object;
  'visual-item-text': object;
  'visual-checklist': object;
  /** Without `checked`, an ordinary item between checklist items. */
  'visual-check-item': { readonly checked?: boolean };
  'visual-badges': object;
  'visual-badge': { readonly tone: VisualTone };
  'visual-progress': { readonly percent?: number };
  'visual-skeleton': { readonly shape: 'text' | 'item' };
}

export type VisualElementName = keyof VisualElements;
