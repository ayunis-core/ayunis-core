import {
  buildSourceUploadKey,
  buildSyncedOriginalKey,
  uploadObjectFileName,
} from './source-upload.constants';

const ORG_ID = '8bb5c4c1-3ccf-4d06-a936-c79bd2309a22';
const SOURCE_ID = 'e943a240-9dfd-490d-803e-d92839b5d699';
// MinIO answers XMinioInvalidObjectName for a key segment above 255 bytes.
const MAX_SEGMENT_BYTES = 255;

function segmentsOf(key: string): number[] {
  return key.split('/').map((segment) => Buffer.byteLength(segment));
}

describe('uploadObjectFileName', () => {
  it('keeps a name that fits a key segment', () => {
    const name = `${'a'.repeat(251)}.txt`;
    expect(uploadObjectFileName(name)).toBe(name);
  });

  it('shortens a longer name to a key segment and keeps its extension', () => {
    const shortened = uploadObjectFileName(`${'a'.repeat(252)}.txt`);
    expect(shortened).toBe(`${'a'.repeat(251)}.txt`);
  });

  it('shortens a name of replaced characters', () => {
    const shortened = uploadObjectFileName(`${'ä'.repeat(400)}.pdf`);
    expect(shortened).toBe(`${'_'.repeat(251)}.pdf`);
  });

  it('drops an extension too long to be one', () => {
    const shortened = uploadObjectFileName(`a.${'b'.repeat(300)}`);
    expect(shortened).toHaveLength(MAX_SEGMENT_BYTES);
  });
});

describe('storage keys of originals', () => {
  // A crawled page is stored under its title, which no limit bounds.
  const pageTitle = `${'Bekanntmachung der Satzung '.repeat(20)}.txt`;

  it('builds a synced original key MinIO accepts for a long page title', () => {
    const key = buildSyncedOriginalKey(ORG_ID, SOURCE_ID, pageTitle);
    expect(Math.max(...segmentsOf(key))).toBeLessThanOrEqual(MAX_SEGMENT_BYTES);
    expect(key.endsWith('.txt')).toBe(true);
  });

  it('builds an upload key MinIO accepts for a long file name', () => {
    const key = buildSourceUploadKey(ORG_ID, SOURCE_ID, pageTitle);
    expect(Math.max(...segmentsOf(key))).toBeLessThanOrEqual(MAX_SEGMENT_BYTES);
  });
});
