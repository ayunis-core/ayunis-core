import { recordingSummary } from 'src/domain/recordings/testing/recording-summary.fixtures';
import { RecordingSummaryStatus } from './recording-summary-status.enum';

describe('RecordingSummary.isGenerated', () => {
  it.each([null, ''])(
    'does not count finished minutes without content (%j) as generated, so they cannot be opened, exported or given to a chat',
    (content) => {
      expect(
        recordingSummary({
          status: RecordingSummaryStatus.READY,
          content,
        }).isGenerated(),
      ).toBe(false);
    },
  );

  it('counts minutes only once their run is finished, not when a failed run left their content', () => {
    const generated = [
      RecordingSummaryStatus.READY,
      RecordingSummaryStatus.RUNNING,
      RecordingSummaryStatus.FAILED,
    ].map((status) =>
      recordingSummary({ status, content: '## Thema' }).isGenerated(),
    );
    expect(generated).toEqual([true, false, false]);
  });
});
