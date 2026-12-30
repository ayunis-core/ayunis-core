import type {
  ChartType,
  ListLayout,
  VisualIcon,
  VisualTone,
} from '#/vocabulary.ts';

/** What every visual's outer element has. */
export interface VisualLanguageProps {
  /** The language of its text, where it may not be that of the page. */
  readonly lang?: string;
}

export interface VisualFrameProps extends VisualLanguageProps {
  /** The answer is still writing this visual. */
  readonly pending?: boolean;
}

/** The checklist items inside a visual, which its progress bar follows. */
export interface VisualTasksProps {
  readonly tasks?: number;
  readonly tasksDone?: number;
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
  'visual-card': VisualFrameProps & VisualTasksProps;
  'visual-columns': VisualFrameProps & { readonly count: number };
  'visual-column': VisualTasksProps;
  'visual-list': VisualFrameProps & VisualTasksProps;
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
  'visual-check-item': object;
  /** An item's box with its text; ordinary items of the list have none. */
  'visual-check': { readonly checked: boolean };
  'visual-badges': object;
  'visual-badge': { readonly tone: VisualTone };
  /** Without `percent`, it follows the checklist of the visual around it. */
  'visual-progress': { readonly percent?: number };
  'visual-buttons': object;
  /** Sends its label as the user's message, with the checklist around it. */
  'visual-button': object;
  /**
   * Holds its `visual-title`, its `visual-chart-data` and, with other
   * content, a `visual-body`.
   */
  'visual-chart': VisualLanguageProps & { readonly type: ChartType };
  /**
   * The chart's table: the first column names the values, each column whose
   * header cell has `data-series` is a series, and `data-value` is what a
   * cell of it draws.
   */
  'visual-chart-data': object;
  /** A table of the plan, below its `visual-title` and above other content. */
  'visual-schedule': VisualLanguageProps;
  'visual-schedule-table': {
    readonly periods: number;
    /** How many letters one period must fit for the bars' words not to break. */
    readonly letters: number;
  };
  /** The top row: what the tracks are, then the periods. */
  'visual-schedule-periods': object;
  'visual-schedule-period': object;
  /** A row that names the tracks below it. */
  'visual-schedule-group': { readonly periods: number };
  /** A row with its `visual-schedule-name`, bars and gaps. */
  'visual-schedule-track': object;
  'visual-schedule-name': object;
  /** `accent` tells neighbouring groups apart. */
  'visual-schedule-bar': {
    readonly periods: number;
    readonly accent: 'strong' | 'soft';
  };
  /** The periods a bar covers, in words. */
  'visual-schedule-span': object;
  'visual-schedule-gap': object;
  /** Mermaid source; the element's child is its code block. */
  'visual-flowchart': VisualLanguageProps & { readonly source: string };
  'visual-skeleton': {
    readonly shape: 'text' | 'item' | 'chart' | 'schedule' | 'flowchart';
  };
}

export type VisualElementName = keyof VisualElements;
