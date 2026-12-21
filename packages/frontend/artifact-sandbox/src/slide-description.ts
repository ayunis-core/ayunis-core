/**
 * A rendered slide described as the objects a PowerPoint slide is made of,
 * for the app's PowerPoint export. Positions and sizes are stage pixels
 * (1280 × 720, 96 per inch), font sizes and spacing too.
 */

/** A solid colour: `RRGGBB` and its opacity from 0 to 1. */
export interface DescribedColor {
  readonly hex: string;
  readonly alpha: number;
}

export interface StageBox {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
}

export interface TextRun {
  readonly text: string;
  /** The first named font of the CSS font stack, or a common font for a generic family. */
  readonly fontFace: string;
  readonly fontSize: number;
  readonly bold: boolean;
  readonly italic: boolean;
  readonly underline: boolean;
  readonly strike: boolean;
  readonly color: DescribedColor;
  /** The background of an inline element around the text. */
  readonly highlight: string | null;
  readonly letterSpacing: number;
  /** Starts a new line in the same paragraph (a list item's second line, say). */
  readonly breakBefore: boolean;
}

export type BulletStyle =
  | { readonly type: 'bullet'; readonly character: string }
  | {
      readonly type: 'number';
      readonly numbering: string;
      readonly startAt: number;
    };

export interface TextParagraph {
  readonly runs: readonly TextRun[];
  readonly align: 'left' | 'center' | 'right' | 'justify';
  /** The CSS line height; null for `normal`. */
  readonly lineHeight: number | null;
  readonly spaceBefore: number;
  /** A list item: its marker, how deep it is nested, and how far its text starts from the marker. */
  readonly bullet: {
    readonly style: BulletStyle;
    readonly level: number;
    readonly indent: number;
  } | null;
}

export interface TextBody {
  readonly paragraphs: readonly TextParagraph[];
  readonly valign: 'top' | 'middle' | 'bottom';
  /** The space between the box's edges and its text. */
  readonly insets: {
    readonly top: number;
    readonly right: number;
    readonly bottom: number;
    readonly left: number;
  };
  /** False for text the browser shows on one line, so PowerPoint keeps it on one. */
  readonly wrap: boolean;
}

export interface DescribedLine {
  readonly color: DescribedColor;
  readonly width: number;
}

/** A text box, or a rectangle, rounded rectangle or ellipse with or without text. */
export interface ShapeObject {
  readonly kind: 'shape';
  readonly box: StageBox;
  readonly geometry: 'rect' | 'roundRect' | 'ellipse';
  /** The corner radius of a rounded rectangle. */
  readonly radius: number;
  readonly fill: DescribedColor | null;
  readonly line: DescribedLine | null;
  readonly text: TextBody | null;
}

export interface LineObject {
  readonly kind: 'line';
  readonly from: { readonly x: number; readonly y: number };
  readonly to: { readonly x: number; readonly y: number };
  readonly line: DescribedLine;
  readonly arrow: boolean;
}

export interface TableCellDescription {
  readonly paragraphs: readonly TextParagraph[];
  readonly fill: DescribedColor | null;
  /** Top, right, bottom, left; null where the cell has no border. */
  readonly borders: readonly [
    DescribedLine | null,
    DescribedLine | null,
    DescribedLine | null,
    DescribedLine | null,
  ];
  readonly insets: TextBody['insets'];
  readonly valign: TextBody['valign'];
  readonly colspan: number;
  readonly rowspan: number;
}

export interface TableObject {
  readonly kind: 'table';
  readonly box: StageBox;
  readonly columnWidths: readonly number[];
  /** Each row's cells, without the places a span from an earlier cell covers. */
  readonly rows: readonly {
    readonly height: number;
    readonly cells: readonly TableCellDescription[];
  }[];
}

/**
 * A picture bound to the deck: the PNG or JPEG bytes as a `data:` URL. With
 * `cover`, the picture fills the box and is cropped to it from the middle,
 * so its natural size gives the crop.
 */
export interface PictureObject {
  readonly kind: 'picture';
  readonly box: StageBox;
  readonly src: string;
  readonly cover: { readonly width: number; readonly height: number } | null;
  readonly alt: string;
  /** The opacity of the image and its ancestors, from 0 to 1. */
  readonly opacity: number;
  /** Shown as an ellipse, as `border-radius: 50%` draws it. */
  readonly ellipse: boolean;
}

/** A part PowerPoint has no object for, drawn as a PNG at its place. */
export interface RasterObject {
  readonly kind: 'raster';
  readonly box: StageBox;
  readonly src: string;
}

export type ChartType = 'bar' | 'column' | 'line' | 'area' | 'pie' | 'doughnut';

export interface ChartSeriesDescription {
  readonly name: string;
  /** `RRGGBB`. */
  readonly color: string;
  /** One per category; null where the row has no number. */
  readonly values: readonly (number | null)[];
}

/** A `SlideChart` with its data, as a native PowerPoint chart. */
export interface ChartObject {
  readonly kind: 'chart';
  readonly box: StageBox;
  /** `bar` runs horizontally, `column` vertically. */
  readonly type: ChartType;
  readonly categories: readonly string[];
  /** Pie and doughnut have one. */
  readonly series: readonly ChartSeriesDescription[];
  /** Pie and doughnut: each slice's colour (`RRGGBB`), in category order. */
  readonly sliceColors: readonly string[];
  readonly stacked: boolean;
  readonly legend: boolean;
  /** Each value written next to its bar, point or slice. */
  readonly labels: boolean;
  readonly categoryTitle: string | null;
  readonly valueTitle: string | null;
  /** Tick labels, legend and axis titles; colours are `RRGGBB`. */
  readonly text: {
    readonly fontFace: string;
    readonly fontSize: number;
    readonly color: string;
  };
  readonly labelColor: string;
  readonly gridColor: string;
}

export type SlideObject =
  | ShapeObject
  | LineObject
  | TableObject
  | PictureObject
  | RasterObject
  | ChartObject;

export interface SlideDescription {
  readonly slideId: string;
  readonly background: DescribedColor | null;
  /** In painting order: later objects lie on top. */
  readonly objects: readonly SlideObject[];
}
