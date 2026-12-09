import { deflateSync } from 'zlib';
import { File } from 'src/domain/retrievers/file-retrievers/domain/file.entity';
import { NpmPdfParseFileRetrieverHandler } from './npm-pdf-parse-file-retriever.handler';

const RESOLUTION = 'Beschluss der Gemeindevertretung';

const READABLE_STREAM = deflateSync(
  Buffer.from(`BT /F1 12 Tf 72 720 Td (${RESOLUTION}) Tj ET`),
);

// Each fails on the first block PDF.js inflates, with a different message.
const CORRUPT_STREAMS: Array<[message: string, stream: Buffer]> = [
  ['Bad block header in flate stream', Buffer.from([0x78, 0x9c, 0x01])],
  [
    'Bad uncompressed block length in flate stream',
    Buffer.from([0x78, 0x9c, 0x01, 0x05, 0x00, 0x00, 0x00, 0x41]),
  ],
  [
    'Unknown block type in flate stream',
    Buffer.from([0x78, 0x9c, 0x07, 0xff, 0xff, 0xff, 0xff, 0xff]),
  ],
];

/** A PDF with one page per Flate-encoded content stream, written as given. */
function pdfWithContentStreams(streams: Buffer[]): Buffer {
  const fontNumber = 3 + streams.length * 2;
  const kids = streams.map((_, index) => `${3 + index * 2} 0 R`).join(' ');
  const objects: Buffer[] = [
    Buffer.from('<< /Type /Catalog /Pages 2 0 R >>'),
    Buffer.from(`<< /Type /Pages /Kids [${kids}] /Count ${streams.length} >>`),
    ...streams.flatMap((stream, index) => [
      Buffer.from(
        `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents ${4 + index * 2} 0 R /Resources << /Font << /F1 ${fontNumber} 0 R >> >> >>`,
      ),
      Buffer.concat([
        Buffer.from(
          `<< /Length ${stream.length} /Filter /FlateDecode >>\nstream\n`,
        ),
        stream,
        Buffer.from('\nendstream'),
      ]),
    ]),
    Buffer.from('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>'),
  ];

  const parts: Buffer[] = [Buffer.from('%PDF-1.4\n')];
  const offsets: number[] = [];
  let length = parts[0].length;
  objects.forEach((object, index) => {
    offsets.push(length);
    const part = Buffer.concat([
      Buffer.from(`${index + 1} 0 obj\n`),
      object,
      Buffer.from('\nendobj\n'),
    ]);
    parts.push(part);
    length += part.length;
  });
  const entries = offsets
    .map((offset) => `${String(offset).padStart(10, '0')} 00000 n \n`)
    .join('');
  parts.push(
    Buffer.from(
      `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n${entries}` +
        `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\n` +
        `startxref\n${length}\n%%EOF\n`,
    ),
  );
  return Buffer.concat(parts);
}

function pdfFile(streams: Buffer[]): File {
  return new File(
    pdfWithContentStreams(streams),
    'ratsprotokoll.pdf',
    'application/pdf',
  );
}

// Node reports an unhandled rejection once the microtasks of the turn that
// rejected have run; Jest fails the test that is running at that moment.
async function letUnhandledRejectionsSurface(): Promise<void> {
  await new Promise((resolve) => setTimeout(resolve, 20));
}

describe('NpmPdfParseFileRetrieverHandler with a corrupt content stream', () => {
  const handler = new NpmPdfParseFileRetrieverHandler();

  afterEach(letUnhandledRejectionsSurface);

  it('reads the generated PDF when its content stream is intact', async () => {
    const result = await handler.processFile(pdfFile([READABLE_STREAM]));

    expect(result.pages[0].text).toContain(RESOLUTION);
  });

  describe.each(CORRUPT_STREAMS)('%s', (_message, stream) => {
    it.each([[{ splitPages: true }], [undefined]])(
      'reports the document as unprocessable (options: %j)',
      async (options) => {
        await expect(
          handler.processFile(pdfFile([stream]), options),
        ).rejects.toMatchObject({
          code: 'UNPROCESSABLE_DOCUMENT',
          statusCode: 422,
          metadata: {
            fileName: 'ratsprotokoll.pdf',
            parserReason: 'invalid_flate_stream',
          },
        });
      },
    );
  });

  it('keeps the text of the readable pages when one page is corrupt', async () => {
    const file = pdfFile([CORRUPT_STREAMS[0][1], READABLE_STREAM]);

    const pages = await handler.processFile(file, { splitPages: true });
    const whole = await handler.processFile(file);

    expect(pages.pages.map((page) => page.text)).toEqual(['', RESOLUTION]);
    expect(whole.pages[0].text).toContain(RESOLUTION);
  });
});
