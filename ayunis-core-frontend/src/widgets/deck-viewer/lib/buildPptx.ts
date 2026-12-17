import type PptxGenJS from 'pptxgenjs';
import type {
  DescribedColor,
  LineObject,
  PictureObject,
  RasterObject,
  ShapeObject,
  SlideDescription,
  StageBox,
  TableObject,
  TextBody,
  TextParagraph,
} from '@ayunis/artifact-sandbox/srcdoc';
import { fixPptxXml } from '@/widgets/deck-viewer/lib/fixPptxXml';

type Slide = PptxGenJS.Slide;
type TextProps = PptxGenJS.TextProps;

// The stage is 1280 × 720 px at 96 px per inch: PowerPoint's 16:9 layout.
const PX_PER_INCH = 96;
const PT_PER_PX = 0.75;

const inch = (px: number) => px / PX_PER_INCH;
const pt = (px: number) => px * PT_PER_PX;

function position(box: StageBox) {
  return {
    x: inch(box.x),
    y: inch(box.y),
    w: inch(box.width),
    h: inch(box.height),
  };
}

function color(value: DescribedColor) {
  return {
    color: value.hex,
    transparency: Math.round((1 - value.alpha) * 100),
  };
}

function bulletOptions(
  bullet: NonNullable<TextParagraph['bullet']>,
): TextProps['options'] {
  const indent = pt(bullet.indent);
  const { style } = bullet;
  return {
    indentLevel: bullet.level,
    bullet:
      style.type === 'bullet'
        ? { characterCode: style.character, indent }
        : {
            type: 'number',
            // pptxgenjs 4.0.1 writes the numbering from the deprecated `style`.
            style: style.numbering,
            numberStartAt: style.startAt,
            indent,
          },
  };
}

function paragraphOptions(paragraph: TextParagraph): TextProps['options'] {
  return {
    align: paragraph.align,
    lineSpacing:
      paragraph.lineHeight === null ? undefined : pt(paragraph.lineHeight),
    paraSpaceBefore: pt(paragraph.spaceBefore),
    ...(paragraph.bullet ? bulletOptions(paragraph.bullet) : { bullet: false }),
  };
}

/**
 * Paragraph options go on every run; `breakLine` on a paragraph's last run
 * starts the next paragraph.
 */
function textRuns(paragraphs: readonly TextParagraph[]): TextProps[] {
  return paragraphs.flatMap((paragraph) =>
    paragraph.runs.map((run, index): TextProps => ({
      text: run.text,
      options: {
        ...paragraphOptions(paragraph),
        fontFace: run.fontFace,
        fontSize: pt(run.fontSize),
        bold: run.bold,
        italic: run.italic,
        underline: run.underline ? { style: 'sng' } : undefined,
        strike: run.strike ? 'sngStrike' : undefined,
        ...color(run.color),
        highlight: run.highlight ?? undefined,
        charSpacing: run.letterSpacing ? pt(run.letterSpacing) : undefined,
        softBreakBefore: run.breakBefore,
        breakLine: index === paragraph.runs.length - 1,
      },
    })),
  );
}

function textBoxOptions(text: TextBody): PptxGenJS.TextPropsOptions {
  const { insets } = text;
  return {
    // pptxgenjs reads a text box's margin as left, right, bottom, top.
    margin: [
      pt(insets.left),
      pt(insets.right),
      pt(insets.bottom),
      pt(insets.top),
    ],
    valign: text.valign,
    wrap: text.wrap,
  };
}

function addShape(pptx: PptxGenJS, slide: Slide, shape: ShapeObject): void {
  const geometry = {
    rect: pptx.ShapeType.rect,
    roundRect: pptx.ShapeType.roundRect,
    ellipse: pptx.ShapeType.ellipse,
  }[shape.geometry];
  const options: PptxGenJS.TextPropsOptions = {
    ...position(shape.box),
    shape: geometry,
    rectRadius: shape.geometry === 'roundRect' ? inch(shape.radius) : undefined,
    fill: shape.fill ? color(shape.fill) : { type: 'none' },
    line: shape.line
      ? { ...color(shape.line.color), width: pt(shape.line.width) }
      : undefined,
  };
  const runs = shape.text ? textRuns(shape.text.paragraphs) : [];
  if (shape.text && runs.length > 0) {
    slide.addText(runs, {
      ...options,
      ...textBoxOptions(shape.text),
      isTextBox: !shape.fill && !shape.line,
    });
  } else {
    slide.addShape(geometry, options);
  }
}

function addLine(pptx: PptxGenJS, slide: Slide, line: LineObject): void {
  const { from, to } = line;
  slide.addShape(pptx.ShapeType.line, {
    x: inch(Math.min(from.x, to.x)),
    y: inch(Math.min(from.y, to.y)),
    w: inch(Math.abs(to.x - from.x)),
    h: inch(Math.abs(to.y - from.y)),
    flipH: to.x < from.x,
    flipV: to.y < from.y,
    line: {
      ...color(line.line.color),
      width: pt(line.line.width),
      endArrowType: line.arrow ? 'triangle' : undefined,
    },
  });
}

function cellMargin({
  top,
  right,
  bottom,
  left,
}: TextBody['insets']): [number, number, number, number] {
  // pptxgenjs reads a cell margin as points when its first value is 1 or more.
  const unit = inch(top) >= 1 ? pt : inch;
  return [unit(top), unit(right), unit(bottom), unit(left)];
}

const WHITE: DescribedColor = { hex: 'FFFFFF', alpha: 1 };

/** `top` painted over `under`, as one solid colour. */
function blend(top: DescribedColor, under: DescribedColor): string {
  const channel = (hex: string, at: number) =>
    parseInt(hex.slice(at, at + 2), 16);
  return [0, 2, 4]
    .map((at) =>
      Math.round(
        channel(top.hex, at) * top.alpha +
          channel(under.hex, at) * (1 - top.alpha),
      )
        .toString(16)
        .padStart(2, '0'),
    )
    .join('')
    .toUpperCase();
}

/**
 * pptxgenjs has no transparency for cell borders, so a translucent border
 * is mixed with what lies under it: the cell's fill or the slide's.
 */
function cellBorders(
  cell: TableObject['rows'][number]['cells'][number],
  background: DescribedColor,
): PptxGenJS.TableCellProps['border'] {
  const under = cell.fill
    ? { hex: blend(cell.fill, background), alpha: 1 }
    : background;
  return cell.borders.map((border) =>
    border
      ? {
          type: 'solid',
          pt: pt(border.width),
          color: blend(border.color, under),
        }
      : { type: 'none' },
  ) as PptxGenJS.TableCellProps['border'];
}

function addTable(
  slide: Slide,
  table: TableObject,
  background: DescribedColor,
): void {
  const rows = table.rows.map((row) =>
    row.cells.map((cell): PptxGenJS.TableCell => ({
      text: textRuns(cell.paragraphs),
      options: {
        fill: cell.fill ? color(cell.fill) : undefined,
        border: cellBorders(cell, background),
        margin: cellMargin(cell.insets),
        valign: cell.valign,
        colspan: cell.colspan > 1 ? cell.colspan : undefined,
        rowspan: cell.rowspan > 1 ? cell.rowspan : undefined,
      },
    })),
  );
  slide.addTable(rows, {
    x: inch(table.box.x),
    y: inch(table.box.y),
    w: inch(table.columnWidths.reduce((sum, width) => sum + width, 0)),
    colW: table.columnWidths.map(inch),
    rowH: table.rows.map((row) => inch(row.height)),
  });
}

function addPicture(slide: Slide, picture: PictureObject | RasterObject): void {
  const box = position(picture.box);
  if (picture.kind === 'raster') {
    slide.addImage({ data: picture.src, ...box });
    return;
  }
  const { cover } = picture;
  slide.addImage({
    data: picture.src,
    altText: picture.alt,
    transparency: Math.round((1 - picture.opacity) * 100),
    rounding: picture.ellipse,
    ...box,
    // The picture keeps its proportions and PowerPoint crops it to the box.
    ...(cover
      ? {
          h: (box.w * cover.height) / cover.width,
          sizing: { type: 'cover', w: box.w, h: box.h },
        }
      : {}),
  });
}

function addSlide(pptx: PptxGenJS, description: SlideDescription): void {
  const slide = pptx.addSlide();
  if (description.background) {
    slide.background = color(description.background);
  }
  for (const object of description.objects) {
    if (object.kind === 'shape') addShape(pptx, slide, object);
    else if (object.kind === 'line') addLine(pptx, slide, object);
    else if (object.kind === 'table') {
      addTable(slide, object, description.background ?? WHITE);
    } else addPicture(slide, object);
  }
}

/** The deck as a .pptx file, one slide per description. */
export async function buildPptx(
  title: string,
  slides: readonly SlideDescription[],
): Promise<Blob> {
  const { default: PptxGenJSClass } = await import('pptxgenjs');
  const pptx = new PptxGenJSClass();
  pptx.layout = 'LAYOUT_WIDE';
  pptx.title = title;
  pptx.author = '';
  pptx.company = '';
  for (const slide of slides) addSlide(pptx, slide);
  const file = (await pptx.write({ outputType: 'arraybuffer' })) as ArrayBuffer;
  return fixPptxXml(file);
}
