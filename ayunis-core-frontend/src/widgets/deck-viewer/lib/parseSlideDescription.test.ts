import { describe, expect, it } from 'vitest';
import { parseSlideDescription } from './parseSlideDescription';

const run = {
  text: 'Haushalt 2027',
  fontFace: 'Segoe UI',
  fontSize: 40,
  bold: true,
  italic: false,
  underline: false,
  strike: false,
  color: { hex: '5F55A6', alpha: 1 },
  highlight: null,
  letterSpacing: -0.4,
  breakBefore: false,
};

function slide(overrides: { run?: object; src?: string } = {}) {
  return {
    slideId: 'a1',
    background: { hex: 'FFFFFF', alpha: 1 },
    objects: [
      {
        kind: 'shape',
        box: { x: 64, y: 64, width: 1152, height: 46 },
        geometry: 'rect',
        radius: 0,
        fill: null,
        line: null,
        text: {
          paragraphs: [
            {
              runs: [{ ...run, ...overrides.run }],
              align: 'left',
              lineHeight: 46,
              spaceBefore: 0,
              bullet: null,
            },
          ],
          valign: 'top',
          insets: { top: 0, right: 0, bottom: 0, left: 0 },
          wrap: false,
        },
      },
      {
        kind: 'raster',
        box: { x: 64, y: 200, width: 64, height: 64 },
        src: overrides.src ?? 'data:image/png;base64,iVBORw0KGgo=',
      },
    ],
  };
}

describe('parseSlideDescription', () => {
  it('accepts a slide as the sandbox describes it', () => {
    expect(parseSlideDescription(slide())).toEqual(slide());
  });

  it('refuses a font name that would write markup into the file', () => {
    expect(
      parseSlideDescription(
        slide({
          run: {
            fontFace: 'Arial"/><a:hlinkClick r:id="rId1"/><a:latin typeface="x',
          },
        }),
      ),
    ).toBeNull();
  });

  it('refuses a colour that is not six hex digits', () => {
    expect(
      parseSlideDescription(
        slide({ run: { color: { hex: '000000"/><x', alpha: 1 } } }),
      ),
    ).toBeNull();
  });

  it('refuses a picture that is not a PNG or JPEG data URL', () => {
    expect(
      parseSlideDescription(
        slide({ src: 'data:image/svg+xml;base64,PHN2Zz48L3N2Zz4=' }),
      ),
    ).toBeNull();
  });
});
