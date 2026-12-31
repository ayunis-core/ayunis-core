import type { UUID } from 'crypto';
import { SyncedFile } from './synced-file.entity';
import { SyncedFileState } from './synced-file-state.enum';

describe('SyncedFile', () => {
  it('is not at the version of a job whose document was removed and imported again meanwhile', () => {
    const jobDocument = '66666666-6666-4666-8666-666666666666' as UUID;
    const file = new SyncedFile({
      locationId: '55555555-5555-4555-8555-555555555555',
      externalId: 'Hundesteuer',
      name: 'Hundesteuer.pdf',
      path: 'Satzungen/Hundesteuer.pdf',
      version: 'v1',
      size: 1024,
      state: SyncedFileState.IMPORTED,
      sourceId: jobDocument,
    });
    expect(file.isAt(jobDocument, 'v1')).toBe(true);

    file.importAs('77777777-7777-4777-8777-777777777777');

    expect(file.isAt(jobDocument, 'v1')).toBe(false);
  });
});
