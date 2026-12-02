import { RecordingListTool } from './recording-list-tool.entity';
import { RecordingSearchScope } from './recording-search-tool.entity';

describe(RecordingListTool.name, () => {
  const tool = new RecordingListTool(new RecordingSearchScope(null));

  it('refuses a name or speaker without a word, which would match every recording', () => {
    expect(() => tool.validateParams({ name: ' - ' })).toThrow(
      "'name' must contain a letter or digit",
    );
    expect(() => tool.validateParams({ speaker: '…' })).toThrow(
      "'speaker' must contain a letter or digit",
    );
    expect(tool.validateParams({ speaker: 'Speaker 2' }).speaker).toBe(
      'Speaker 2',
    );
  });
});
