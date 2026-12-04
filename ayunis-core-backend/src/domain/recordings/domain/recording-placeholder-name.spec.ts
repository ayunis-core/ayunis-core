import { placeholderRecordingName } from './recording-placeholder-name';

describe(placeholderRecordingName.name, () => {
  it('names the recording after its creation day in Berlin, zero-padded', () => {
    expect(placeholderRecordingName(new Date('2026-03-05T10:00:00Z'))).toBe(
      'Besprechung vom 05.03.2026',
    );
  });

  it('uses the Berlin date while UTC is still on the previous day', () => {
    expect(placeholderRecordingName(new Date('2026-07-14T22:30:00Z'))).toBe(
      'Besprechung vom 15.07.2026',
    );
    expect(placeholderRecordingName(new Date('2026-12-31T23:30:00Z'))).toBe(
      'Besprechung vom 01.01.2027',
    );
  });
});
