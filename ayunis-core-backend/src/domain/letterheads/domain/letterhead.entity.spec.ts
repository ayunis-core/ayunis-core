import { randomUUID } from 'crypto';
import { Letterhead } from './letterhead.entity';

const margins = { top: 45, bottom: 20, left: 25, right: 20 };
const now = new Date('2026-06-15T10:00:00.000Z');
const letterhead = new Letterhead({
  orgId: randomUUID(),
  name: 'Stadtverwaltung Musterstadt',
  description: 'Offizielles Briefpapier',
  fontFamily: 'Georgia',
  fontSizePt: 11,
  firstPageStoragePath: 'first.pdf',
  continuationPageStoragePath: 'continuation.pdf',
  firstPageMargins: margins,
  continuationPageMargins: margins,
});

describe('Letterhead.withChanges', () => {
  it('keeps omitted fields and clears those set to null', () => {
    const changed = letterhead.withChanges(
      { description: null, fontFamily: null },
      now,
    );

    expect(changed).toMatchObject({
      name: 'Stadtverwaltung Musterstadt',
      description: null,
      fontFamily: null,
      fontSizePt: 11,
      firstPageStoragePath: 'first.pdf',
      continuationPageStoragePath: 'continuation.pdf',
    });
  });

  it('keeps a new continuation page even when the current one is to be removed', () => {
    const changed = letterhead.withChanges(
      {
        continuationPageStoragePath: 'replacement.pdf',
        removeContinuationPage: true,
      },
      now,
    );

    expect(changed.continuationPageStoragePath).toBe('replacement.pdf');
  });
});
