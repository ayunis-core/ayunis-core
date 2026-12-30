import { buildUploadSession } from 'src/domain/sources/testing/source-upload.fixtures';
import { SourceUploadSessionStatus } from './source-upload-session-status.enum';

const DEADLINE = new Date('2026-12-30T12:00:00.000Z');
const at = (offsetMs: number) => new Date(DEADLINE.getTime() + offsetMs);

describe('SourceUploadSession deadline', () => {
  it.each([
    [-1, false],
    [0, true],
    [1, true],
  ])(
    'treats a session %s ms from its deadline as expired: %s',
    (offsetMs, expired) => {
      const session = buildUploadSession({ expiresAt: DEADLINE });
      expect(session.isExpired(at(offsetMs))).toBe(expired);
      expect(session.isTransferable(at(offsetMs))).toBe(!expired);
    },
  );

  it.each(
    Object.values(SourceUploadSessionStatus).filter(
      (status) => status !== SourceUploadSessionStatus.PENDING,
    ),
  )('takes no more bytes for a %s session before its deadline', (status) => {
    const session = buildUploadSession({ expiresAt: DEADLINE, status });
    expect(session.isTransferable(at(-1))).toBe(false);
  });
});
