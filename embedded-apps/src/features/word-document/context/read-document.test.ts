// @vitest-environment jsdom
import { webcrypto } from 'node:crypto';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type {
  WordDocumentAdapter,
  WordDocumentRead,
} from '@/features/word-document/host/word-document';
import { executeWordReadDocument } from '@/features/word-document/context/read-document';
import { createWordSelectionSnapshots } from '@/features/word-document/context/selection-snapshots';

const wordNamespace =
  'http://schemas.openxmlformats.org/wordprocessingml/2006/main';

function documentXml(content: string): string {
  return `<w:document xmlns:w="${wordNamespace}"><w:body>${content}</w:body></w:document>`;
}

function paragraph(text: string): string {
  return `<w:p><w:r><w:t>${text}</w:t></w:r></w:p>`;
}

function setup(source: WordDocumentRead) {
  const adapter: WordDocumentAdapter = {
    read: (_target, _signal, consume) => consume(source),
  };
  return {
    adapter,
    snapshots: createWordSelectionSnapshots(),
    signal: new AbortController().signal,
  };
}

function trackedSelection(release: () => Promise<void>) {
  return {
    documentKey: Symbol('document'),
    documentUrl: 'https://documents.example/private',
    range: {} as Word.Range,
    release,
  };
}

describe('read bounded Word document context', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('keeps headings, list nesting and table cells while ignoring deleted text', async () => {
    const source = documentXml(
      '<w:p><w:pPr><w:pStyle w:val="Heading2"/></w:pPr><w:r><w:t>Agenda</w:t></w:r></w:p>' +
        '<w:p><w:pPr><w:numPr><w:ilvl w:val="1"/><w:numId w:val="7"/></w:numPr></w:pPr>' +
        '<w:r><w:t>Discuss</w:t></w:r><w:del><w:r><w:delText>Deleted</w:delText></w:r></w:del></w:p>' +
        `<w:tbl><w:tr><w:tc>${paragraph('Owner')}</w:tc><w:tc>${paragraph('Clerk')}</w:tc></w:tr></w:tbl>`,
    );
    const result = await executeWordReadDocument(
      { target: 'body' },
      setup({ ooxml: source }),
    );
    expect(JSON.parse(result ?? 'null')).toEqual({
      target: 'body',
      blocks: [
        { kind: 'heading', level: 2, text: 'Agenda' },
        { kind: 'listItem', listId: '7', level: 1, text: 'Discuss' },
        {
          kind: 'table',
          rows: [
            [
              [{ kind: 'paragraph', text: 'Owner' }],
              [{ kind: 'paragraph', text: 'Clerk' }],
            ],
          ],
        },
      ],
    });
  });

  it('rejects escaped output over the full serialized limit before retaining a range', async () => {
    const retain = vi.fn();
    const result = await executeWordReadDocument(
      { target: 'selection' },
      setup({ ooxml: documentXml(paragraph('"'.repeat(15_000))), retain }),
    );
    expect(JSON.parse(result ?? 'null')).toMatchObject({ error: 'too_large' });
    expect(retain).not.toHaveBeenCalled();
    expect(result).not.toContain('""');
  });

  it('declines empty, malformed and invalid-target reads without returning source text', async () => {
    const empty = setup({ ooxml: documentXml(paragraph('  ')) });
    const malformed = setup({ ooxml: '<w:p>private text' });
    for (const [params, deps, error] of [
      [{ target: 'selection' }, empty, 'empty'],
      [{ target: 'body' }, malformed, 'unavailable'],
      [
        { target: 'body', location: 'another document' },
        empty,
        'invalid_target',
      ],
    ] as const) {
      const result = await executeWordReadDocument(params, deps);
      expect(JSON.parse(result ?? 'null')).toMatchObject({ error });
      expect(result).not.toContain('private text');
    }
  });

  it('captures distinct range identities for identical text and clears them with the session', async () => {
    vi.stubGlobal('crypto', webcrypto);
    const release = vi.fn(() => Promise.resolve());
    const first = trackedSelection(release);
    const second = {
      ...trackedSelection(release),
      documentKey: first.documentKey,
    };
    const retain = vi
      .fn<() => Promise<typeof first>>()
      .mockResolvedValueOnce(first)
      .mockResolvedValueOnce(second);
    const dependencies = setup({
      ooxml: documentXml(paragraph('Identical')),
      retain,
    });
    const capture = async () => {
      const output = await executeWordReadDocument(
        { target: 'selection' },
        dependencies,
      );
      expect(output).not.toContain(first.documentUrl);
      const result = JSON.parse(output ?? 'null') as {
        sourceSnapshotId: string;
      };
      return dependencies.snapshots.get(result.sourceSnapshotId);
    };
    const a = await capture();
    const b = await capture();
    expect(a?.id).not.toBe(b?.id);
    expect(a?.source.range).toBe(first.range);
    expect(b?.source.range).toBe(second.range);
    expect(a?.fingerprint).toMatch(/^[a-f0-9]{64}$/);
    expect(b?.fingerprint).toBe(a?.fingerprint);
    dependencies.snapshots.clear();
    expect(dependencies.snapshots.get(a?.id ?? '')).toBeUndefined();
    expect(release).toHaveBeenCalledTimes(2);
  });

  it('releases the range and returns no payload if cancelled while retaining it', async () => {
    vi.stubGlobal('crypto', webcrypto);
    const controller = new AbortController();
    const release = vi.fn(() => Promise.resolve());
    const dependencies = setup({
      ooxml: documentXml(paragraph('Private')),
      retain: () => {
        controller.abort();
        return Promise.resolve(trackedSelection(release));
      },
    });
    await expect(
      executeWordReadDocument(
        { target: 'selection' },
        {
          ...dependencies,
          signal: controller.signal,
        },
      ),
    ).resolves.toBeUndefined();
    expect(release).toHaveBeenCalledOnce();
  });

  it('evicts and untracks the oldest selection at the snapshot limit', () => {
    const snapshots = createWordSelectionSnapshots();
    const release = vi.fn(() => Promise.resolve());
    for (let index = 0; index <= 20; index += 1) {
      snapshots.capture({
        id: String(index),
        fingerprint: 'fingerprint',
        source: trackedSelection(release),
      });
    }
    expect(snapshots.get('0')).toBeUndefined();
    expect(snapshots.get('20')).toBeDefined();
    expect(release).toHaveBeenCalledOnce();
    snapshots.clear();
  });
});
