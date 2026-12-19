import type { SlideDescription } from '@ayunis/artifact-sandbox/srcdoc';
import { z } from 'zod';

// The description comes from a frame running model-written code, and
// pptxgenjs writes most values into the XML unescaped. Colours, fonts,
// numberings and pictures are held to what the sandbox itself produces.
const length = z.number();
const count = z.number().int().min(1).max(1000);

const color = z.object({
  hex: z.string().regex(/^[0-9A-F]{6}$/),
  alpha: z.number().min(0).max(1),
});

const box = z.object({
  x: length,
  y: length,
  width: length.nonnegative(),
  height: length.nonnegative(),
});

const insets = z.object({
  top: length,
  right: length,
  bottom: length,
  left: length,
});

const line = z.object({ color, width: length.nonnegative() });

const run = z.object({
  text: z.string(),
  fontFace: z.string().regex(/^[\p{L}\p{N} _.-]{1,64}$/u),
  fontSize: length.positive(),
  bold: z.boolean(),
  italic: z.boolean(),
  underline: z.boolean(),
  strike: z.boolean(),
  color,
  highlight: z
    .string()
    .regex(/^[0-9A-F]{6}$/)
    .nullable(),
  letterSpacing: length,
  breakBefore: z.boolean(),
});

const bulletStyle = z.discriminatedUnion('type', [
  z.object({
    type: z.literal('bullet'),
    character: z.enum(['2022', '25CB', '25AA']),
  }),
  z.object({
    type: z.literal('number'),
    numbering: z.enum([
      'arabicPeriod',
      'alphaLcPeriod',
      'alphaUcPeriod',
      'romanLcPeriod',
      'romanUcPeriod',
    ]),
    startAt: z.number().int().min(-32767).max(32767),
  }),
]);

const paragraph = z.object({
  runs: z.array(run),
  align: z.enum(['left', 'center', 'right', 'justify']),
  lineHeight: length.positive().nullable(),
  spaceBefore: length.nonnegative(),
  bullet: z
    .object({
      style: bulletStyle,
      level: z.number().int().min(0).max(8),
      indent: length.nonnegative(),
    })
    .nullable(),
});

const valign = z.enum(['top', 'middle', 'bottom']);

const textBody = z.object({
  paragraphs: z.array(paragraph),
  valign,
  insets,
  wrap: z.boolean(),
});

const shape = z.object({
  kind: z.literal('shape'),
  box,
  geometry: z.enum(['rect', 'roundRect', 'ellipse']),
  radius: length.nonnegative(),
  fill: color.nullable(),
  line: line.nullable(),
  text: textBody.nullable(),
});

const point = z.object({ x: length, y: length });

const lineObject = z.object({
  kind: z.literal('line'),
  from: point,
  to: point,
  line,
  arrow: z.boolean(),
});

const cell = z.object({
  paragraphs: z.array(paragraph),
  fill: color.nullable(),
  borders: z.tuple([
    line.nullable(),
    line.nullable(),
    line.nullable(),
    line.nullable(),
  ]),
  insets,
  valign,
  colspan: count,
  rowspan: count,
});

const table = z.object({
  kind: z.literal('table'),
  box,
  columnWidths: z.array(length.nonnegative()).min(1),
  rows: z
    .array(z.object({ height: length.nonnegative(), cells: z.array(cell) }))
    .min(1),
});

const imageData = z
  .string()
  .regex(/^data:image\/(png|jpeg);base64,[A-Za-z0-9+/=]+$/);

const picture = z.object({
  kind: z.literal('picture'),
  box,
  src: imageData,
  cover: z
    .object({ width: length.positive(), height: length.positive() })
    .nullable(),
  alt: z.string(),
  opacity: z.number().min(0).max(1),
  ellipse: z.boolean(),
});

const raster = z.object({ kind: z.literal('raster'), box, src: imageData });

// The sandbox's limits on what it rebuilds as a chart.
const MAX_CHART_CATEGORIES = 1000;
const MAX_CHART_SERIES = 50;

const hex = z.string().regex(/^[0-9A-F]{6}$/);
const fontFace = run.shape.fontFace;

const chart = z
  .object({
    kind: z.literal('chart'),
    box,
    type: z.enum(['bar', 'column', 'line', 'area', 'pie', 'doughnut']),
    categories: z.array(z.string()).min(1).max(MAX_CHART_CATEGORIES),
    series: z
      .array(
        z.object({
          name: z.string(),
          color: hex,
          values: z.array(z.number().nullable()),
        }),
      )
      .min(1)
      .max(MAX_CHART_SERIES),
    sliceColors: z.array(hex).max(MAX_CHART_CATEGORIES),
    stacked: z.boolean(),
    legend: z.boolean(),
    labels: z.boolean(),
    categoryTitle: z.string().nullable(),
    valueTitle: z.string().nullable(),
    text: z.object({ fontFace, fontSize: length.positive(), color: hex }),
    labelColor: hex,
    gridColor: hex,
  })
  .refine(({ categories, series }) =>
    series.every(({ values }) => values.length === categories.length),
  );

const slideDescription = z.object({
  slideId: z.string(),
  background: color.nullable(),
  objects: z.array(
    z.discriminatedUnion('kind', [
      shape,
      lineObject,
      table,
      picture,
      raster,
      chart,
    ]),
  ),
});

/** The slide the sandbox described, or null for anything else. */
export function parseSlideDescription(data: unknown): SlideDescription | null {
  const parsed = slideDescription.safeParse(data);
  return parsed.success ? parsed.data : null;
}
