import { FileType } from 'src/domain/sources/domain/source-type.enum';
import { RunEventReplay } from './run-event-replay.util';

describe('RunEventReplay integration warnings', () => {
  it('retains integration warnings for a reconnecting listener without ending the run', () => {
    const replay = new RunEventReplay();
    replay.record({
      type: 'session',
      threadId: 'thread',
      streaming: true,
      timestamp: 'start',
    });
    replay.record({
      type: 'integration_warning',
      threadId: 'thread',
      integrationId: 'integration',
      integrationName: 'Fynn',
      timestamp: 'warning',
    });
    replay.record({
      type: 'session',
      threadId: 'thread',
      streaming: false,
      timestamp: 'end',
    });
    expect(replay.events().map((event) => event.type)).toEqual([
      'session',
      'integration_warning',
      'session',
    ]);
  });
});

describe('RunEventReplay compaction', () => {
  function compaction(status: 'started' | 'ended') {
    return {
      type: 'compaction' as const,
      threadId: 'thread',
      status,
      timestamp: status,
    };
  }

  it('shows a listener joining mid-compaction that the chat is compacting', () => {
    const replay = new RunEventReplay();
    replay.record(compaction('started'));

    expect(replay.events()).toEqual([compaction('started')]);
  });

  it('shows a listener joining after the compaction ended no compacting status', () => {
    const replay = new RunEventReplay();
    replay.record(compaction('started'));
    replay.record(compaction('ended'));

    expect(replay.events()).toEqual([]);
  });
});

describe('RunEventReplay source import', () => {
  const sources = [
    { id: 'source-1', name: 'Bauantrag.pdf', fileType: FileType.PDF },
  ];
  const message = {
    type: 'message' as const,
    threadId: 'thread',
    message: { id: 'tool-result' } as never,
    timestamp: 'tool-result',
  };
  function sourceImport(status: 'started' | 'ended') {
    return {
      type: 'source_import' as const,
      threadId: 'thread',
      status,
      sources: status === 'started' ? sources : [],
      timestamp: status,
    };
  }

  it('shows a listener joining while the run waits the tool result, then the files it waits for', () => {
    const replay = new RunEventReplay();
    replay.record(message);
    replay.record(sourceImport('started'));

    expect(replay.events()).toEqual([message, sourceImport('started')]);
  });

  it('shows a listener joining after the wait ended no files being waited for', () => {
    const replay = new RunEventReplay();
    replay.record(sourceImport('started'));
    replay.record(sourceImport('ended'));

    expect(replay.events()).toEqual([]);
  });
});
