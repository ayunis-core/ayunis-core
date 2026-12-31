import type { UUID } from 'crypto';
import type { ListedChanges, SyncItem } from './sync-item';
import { assignDocuments, planSync, type SyncPlan } from './sync-plan';
import { SyncedFile } from './synced-file.entity';
import { SyncedFileSkipReason } from './synced-file-skip-reason.enum';
import { SyncedFileState } from './synced-file-state.enum';

const LOCATION_ID = '55555555-5555-4555-8555-555555555555' as UUID;
const DOCUMENT_ID = '66666666-6666-4666-8666-666666666666' as UUID;
const OTHER_DOCUMENT_ID = '77777777-7777-4777-8777-777777777777' as UUID;

const planFor = (
  files: SyncedFile[],
  changes: Partial<ListedChanges>,
  rejections: Record<string, SyncedFileSkipReason> = {},
): SyncPlan =>
  planSync(
    LOCATION_ID,
    files,
    {
      items: [],
      removedItemIds: [],
      keptItemIds: [],
      fullListing: false,
      ...changes,
    },
    new Map(Object.entries(rejections)),
  );

const item = (id: string, changes: Partial<SyncItem> = {}): SyncItem => ({
  id,
  path: `Satzungen/${id}.pdf`,
  name: `${id}.pdf`,
  version: 'v1',
  size: 1024,
  ...changes,
});

type FileParams = ConstructorParameters<typeof SyncedFile>[0];

/** Synced from `item(id)` and processed, unless `changes` say otherwise. */
const importedFile = (id: string, changes: Partial<FileParams> = {}) =>
  new SyncedFile({
    locationId: LOCATION_ID,
    externalId: id,
    name: `${id}.pdf`,
    path: `Satzungen/${id}.pdf`,
    version: 'v1',
    size: 1024,
    state: SyncedFileState.IMPORTED,
    sourceId: DOCUMENT_ID,
    lastSourceId: DOCUMENT_ID,
    documentVersion: 'v1',
    ...changes,
  });

const withoutDocument = (state: SyncedFileState): Partial<FileParams> => ({
  state,
  sourceId: null,
  lastSourceId: null,
  documentVersion: null,
});

describe('planSync', () => {
  it('changes nothing when the listing tells nothing new', () => {
    const file = importedFile('Hundesteuer');

    const plan = planFor([file], {
      items: [item('Hundesteuer')],
      fullListing: true,
    });

    expect(plan).toEqual({
      changed: new Set(),
      removed: [],
      documentsToRemove: [],
      renames: [],
      relabelled: 0,
      contentChanged: [],
      awaitingDocument: [],
      files: [file],
    });
  });

  describe('removing', () => {
    it('removes a file missing from a full listing with its document, and no other', () => {
      const gone = importedFile('Hundesteuer');
      const listed = importedFile('Bauordnung', {
        sourceId: OTHER_DOCUMENT_ID,
      });

      const plan = planFor([gone, listed], {
        items: [item('Bauordnung')],
        fullListing: true,
      });

      expect(plan.removed).toEqual([gone]);
      expect(plan.documentsToRemove).toEqual([DOCUMENT_ID]);
      expect(plan.files).toEqual([listed]);
    });

    it('removes only the files an incremental listing reports as deleted, ignoring unknown ones', () => {
      const deleted = importedFile('Hundesteuer');
      const unlisted = importedFile('Bauordnung', {
        sourceId: OTHER_DOCUMENT_ID,
      });

      const plan = planFor([deleted, unlisted], {
        removedItemIds: ['Hundesteuer', 'never-listed'],
      });

      expect(plan.removed).toEqual([deleted]);
      expect(plan.documentsToRemove).toEqual([DOCUMENT_ID]);
      expect(plan.files).toEqual([unlisted]);
    });

    it.each([
      ['missing from a full listing', { fullListing: true }],
      ['reported as deleted', { removedItemIds: ['Hundesteuer'] }],
    ])(
      'keeps a file the source could not read this time, also when %s',
      (_case, changes) => {
        const file = importedFile('Hundesteuer');

        const plan = planFor([file], {
          ...changes,
          keptItemIds: ['Hundesteuer'],
        });

        expect(plan.removed).toEqual([]);
        expect(plan.documentsToRemove).toEqual([]);
        expect(plan.changed.size).toBe(0);
        expect(plan.files).toEqual([file]);
      },
    );

    it('keeps a file reported as deleted and listed in the same round', () => {
      const file = importedFile('Hundesteuer');

      const plan = planFor([file], {
        items: [item('Hundesteuer')],
        removedItemIds: ['Hundesteuer'],
      });

      expect(plan.removed).toEqual([]);
      expect(plan.documentsToRemove).toEqual([]);
    });
  });

  describe('updating', () => {
    it('renames the document of a renamed file without processing it again', () => {
      const file = importedFile('Hundesteuer');

      const plan = planFor([file], {
        items: [
          item('Hundesteuer', {
            name: 'Hundesteuer 2027.pdf',
            path: 'Archiv/Hundesteuer 2027.pdf',
          }),
        ],
      });

      expect(plan.renames).toEqual([
        { sourceId: DOCUMENT_ID, name: 'Hundesteuer 2027.pdf', url: null },
      ]);
      expect(plan.relabelled).toBe(1);
      expect(plan.changed).toEqual(new Set([file]));
      expect(file.path).toBe('Archiv/Hundesteuer 2027.pdf');
      expect(file.needsProcessing()).toBe(false);
      expect(plan.documentsToRemove).toEqual([]);
    });

    it('points the citation of a document at its new URL without counting it as renamed', () => {
      const file = importedFile('Hundesteuer', {
        url: 'https://www.musterstadt.de/hunde',
      });

      const plan = planFor([file], {
        items: [item('Hundesteuer', { url: 'https://musterstadt.de/hunde' })],
      });

      expect(plan.renames).toEqual([
        {
          sourceId: DOCUMENT_ID,
          name: 'Hundesteuer.pdf',
          url: 'https://musterstadt.de/hunde',
        },
      ]);
      expect(plan.relabelled).toBe(0);
    });

    it('keeps the document of a file with a new version until that is processed', () => {
      const file = importedFile('Hundesteuer');

      const plan = planFor([file], {
        items: [item('Hundesteuer', { version: 'v2', size: 2048 })],
      });

      expect(plan.contentChanged).toEqual([file]);
      expect(plan.documentsToRemove).toEqual([]);
      expect(file).toMatchObject({
        sourceId: DOCUMENT_ID,
        version: 'v2',
        documentVersion: 'v1',
        size: 2048,
      });
      expect(file.needsProcessing()).toBe(true);
    });

    it('goes by the last listing of a file listed twice', () => {
      const file = importedFile('Hundesteuer');

      const plan = planFor([file], {
        items: [
          item('Hundesteuer', { version: 'v2', name: 'Entwurf.pdf' }),
          item('Hundesteuer'),
        ],
      });

      expect(plan.changed.size).toBe(0);
      expect(file).toMatchObject({ name: 'Hundesteuer.pdf', version: 'v1' });
    });
  });

  describe('unprocessable files', () => {
    const encrypted = { Hundesteuer: SyncedFileSkipReason.ENCRYPTED };

    it('removes the document of a file whose new version cannot be processed', () => {
      const file = importedFile('Hundesteuer');

      const plan = planFor(
        [file],
        { items: [item('Hundesteuer', { version: 'v2' })] },
        encrypted,
      );

      expect(plan.documentsToRemove).toEqual([DOCUMENT_ID]);
      expect(plan.contentChanged).toEqual([]);
      expect(plan.removed).toEqual([]);
      expect(file).toMatchObject({
        state: SyncedFileState.SKIPPED,
        skipReason: SyncedFileSkipReason.ENCRYPTED,
        sourceId: null,
        version: 'v2',
      });
    });

    it('keeps the document of a file rejected at the version it already holds', () => {
      const file = importedFile('Hundesteuer');

      const plan = planFor([file], { items: [item('Hundesteuer')] }, encrypted);

      expect(plan.documentsToRemove).toEqual([]);
      expect(plan.changed.size).toBe(0);
      expect(file.sourceId).toBe(DOCUMENT_ID);
    });

    it('skips a file still waiting for a document without waiting for a new version', () => {
      const file = importedFile(
        'Hundesteuer',
        withoutDocument(SyncedFileState.AWAITING_CAPACITY),
      );

      const plan = planFor([file], { items: [item('Hundesteuer')] }, encrypted);

      expect(file.state).toBe(SyncedFileState.SKIPPED);
      expect(plan.changed).toEqual(new Set([file]));
      expect(plan.awaitingDocument).toEqual([]);
    });

    it.each([
      ['stays skipped at the same version', 'v1', SyncedFileState.SKIPPED],
      ['waits for a document', 'v2', SyncedFileState.AWAITING_CAPACITY],
    ])(
      'a skipped file no longer rejected %s',
      (_case, version, expectedState) => {
        const file = importedFile('Hundesteuer', {
          ...withoutDocument(SyncedFileState.SKIPPED),
          skipReason: SyncedFileSkipReason.REMOVED_AFTER_FAILURE,
        });

        planFor([file], { items: [item('Hundesteuer', { version })] });

        expect(file.state).toBe(expectedState);
      },
    );
  });
});

describe('assignDocuments', () => {
  it('gives the room to the first files by path and lets the rest wait', () => {
    const documentRemovedByUser = importedFile('Friedhofssatzung', {
      sourceId: null,
    });
    const plan = planFor([documentRemovedByUser], {
      items: [item('Zweitwohnungssteuer'), item('Bauordnung')],
    });

    assignDocuments(plan, [DOCUMENT_ID]);

    const byPath = plan.awaitingDocument;
    expect(byPath.map(({ externalId }) => externalId)).toEqual([
      'Bauordnung',
      'Friedhofssatzung',
      'Zweitwohnungssteuer',
    ]);
    expect(byPath.map(({ state, sourceId }) => ({ state, sourceId }))).toEqual([
      { state: SyncedFileState.IMPORTED, sourceId: DOCUMENT_ID },
      { state: SyncedFileState.AWAITING_CAPACITY, sourceId: null },
      { state: SyncedFileState.AWAITING_CAPACITY, sourceId: null },
    ]);
    expect(plan.changed).toEqual(new Set(byPath));
  });
});
