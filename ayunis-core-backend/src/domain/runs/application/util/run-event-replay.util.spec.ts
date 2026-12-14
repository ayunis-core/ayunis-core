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
