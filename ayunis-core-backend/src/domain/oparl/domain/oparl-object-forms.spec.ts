import { OparlEntityType } from './oparl-entity-type.enum';
import { preferredForms } from './oparl-object-forms';

const PERSON_ID = 'https://ris.example.de/oparl/person/67';

const form = (
  name: string,
  embedded: boolean,
  oparlModified: string | null,
) => ({
  type: OparlEntityType.PERSON,
  oparlId: PERSON_ID,
  name,
  embedded,
  oparlModified,
});

describe('preferredForms', () => {
  const listed = form('listed', false, '2026-01-10T08:00:00+01:00');
  const older = form('older', true, '2026-03-01T08:00:00+01:00');
  const newer = form('newer', true, '2026-06-01T08:00:00+02:00');
  const undated = form('undated', true, null);

  it.each([[[listed, newer]], [[newer, listed]]])(
    'keeps the listed form of an object, so a shorter embedded one never replaces it',
    (objects) => {
      expect(preferredForms(objects)).toEqual(
        new Map([[OparlEntityType.PERSON, [listed]]]),
      );
    },
  );

  it.each([[[undated, older, newer]], [[newer, older, undated]]])(
    'keeps the latest embedded form of an object that was not listed',
    (objects) => {
      expect(preferredForms(objects)).toEqual(
        new Map([[OparlEntityType.PERSON, [newer]]]),
      );
    },
  );
});
