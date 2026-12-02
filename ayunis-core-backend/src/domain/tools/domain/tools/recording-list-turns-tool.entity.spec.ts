import { RecordingListTurnsTool } from './recording-list-turns-tool.entity';
import { RecordingSearchScope } from './recording-search-tool.entity';

describe(RecordingListTurnsTool.name, () => {
  const tool = new RecordingListTurnsTool(new RecordingSearchScope(null));

  it('names no recording for a recordingId that is no UUID, so it reads nothing instead of failing the lookup', () => {
    expect(tool.validateParams({ recordingId: 'Gemeinderat' })).toEqual({
      recordingId: null,
    });
    expect(
      tool.validateParams({
        recordingId: 'A1B2C3D4-0000-4000-8000-00000000000F',
        speaker: 'Benner',
        fromSeconds: 12.5,
      }),
    ).toEqual({
      recordingId: 'a1b2c3d4-0000-4000-8000-00000000000f',
      speaker: 'Benner',
      fromSeconds: 12.5,
    });
  });
});
