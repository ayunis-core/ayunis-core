/** The lucide icons a visual may show, by their lucide name. */
export const VISUAL_ICONS = [
  'baby',
  'ban',
  'banknote',
  'bell',
  'book-open',
  'briefcase',
  'building',
  'bus',
  'calculator',
  'calendar',
  'car',
  'check',
  'circle-alert',
  'circle-check',
  'circle-help',
  'circle-x',
  'clipboard-list',
  'clock',
  'credit-card',
  'download',
  'file-text',
  'flag',
  'folder',
  'gavel',
  'globe',
  'graduation-cap',
  'hammer',
  'heart',
  'house',
  'id-card',
  'info',
  'key',
  'landmark',
  'laptop',
  'leaf',
  'lightbulb',
  'list-checks',
  'lock',
  'mail',
  'map-pin',
  'message-circle',
  'package',
  'pencil',
  'percent',
  'phone',
  'printer',
  'recycle',
  'scale',
  'search',
  'send',
  'settings',
  'shield-check',
  'signature',
  'star',
  'target',
  'trending-up',
  'triangle-alert',
  'upload',
  'user',
  'users',
  'wallet',
  'wrench',
  'x',
  'zap',
] as const;

export type VisualIcon = (typeof VISUAL_ICONS)[number];

export const VISUAL_TONES = [
  'neutral',
  'info',
  'success',
  'warning',
  'danger',
] as const;

export type VisualTone = (typeof VISUAL_TONES)[number];

export const LIST_LAYOUTS = ['rows', 'cards'] as const;

export type ListLayout = (typeof LIST_LAYOUTS)[number];

export const LIST_MARKERS = ['icon', 'label', 'number'] as const;

export type ListMarker = (typeof LIST_MARKERS)[number];

export const CHART_TYPES = ['bar', 'line', 'pie'] as const;

export type ChartType = (typeof CHART_TYPES)[number];
