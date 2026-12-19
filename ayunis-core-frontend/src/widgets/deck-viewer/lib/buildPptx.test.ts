// @vitest-environment node
import type { ChartObject } from '@ayunis/artifact-sandbox/srcdoc';
import JSZip from 'jszip';
import { describe, expect, it } from 'vitest';
import { buildPptx } from './buildPptx';

const chart: ChartObject = {
  kind: 'chart',
  box: { x: 64, y: 160, width: 760, height: 420 },
  type: 'column',
  categories: ['2025', '2026', '2027'],
  series: [{ name: 'Investitionen', color: '5F55A6', values: [0, null, 2.5] }],
  sliceColors: [],
  stacked: false,
  legend: false,
  labels: true,
  categoryTitle: null,
  valueTitle: 'Mio. €',
  text: { fontFace: 'Segoe UI', fontSize: 18, color: '6E6E73' },
  labelColor: '1D1D1F',
  gridColor: 'D9D9DE',
};

async function chartFiles() {
  const file = await buildPptx('Haushalt', [
    { slideId: 'a1', background: null, objects: [chart] },
  ]);
  const zip = await JSZip.loadAsync(await file.arrayBuffer());
  const [chartXml] = zip.file(/^ppt\/charts\/chart\d+\.xml$/);
  const [workbook] = zip.file(/^ppt\/embeddings\/.*\.xlsx$/);
  const sheet = await (
    await JSZip.loadAsync(await workbook.async('arraybuffer'))
  )
    .file('xl/worksheets/sheet1.xml')!
    .async('string');
  return { chart: await chartXml.async('string'), sheet };
}

describe('buildPptx', () => {
  it("keeps a zero in the chart's data sheet, so PowerPoint's data editor doesn't turn it into a gap", async () => {
    const { sheet } = await chartFiles();

    expect(sheet).toContain('<c r="B2"><v>0</v></c>');
    expect(sheet).toContain('<c r="B4"><v>2.5</v></c>');
  });

  it('leaves a missing value out of the chart and its data sheet instead of writing an empty number', async () => {
    const { chart: xml, sheet } = await chartFiles();

    expect(xml).not.toContain('<c:v></c:v>');
    expect(sheet).not.toContain('<v></v>');
    expect(xml).toContain('<c:pt idx="0"><c:v>0</c:v></c:pt>');
    expect(xml).toContain('<c:pt idx="2"><c:v>2.5</c:v></c:pt>');
  });
});
