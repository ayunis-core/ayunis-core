import { toAcademyCompletionView } from './academy-completion-view';

describe('toAcademyCompletionView', () => {
  it('gives a tie to the academy completion, as the academy_certificate_members view does', () => {
    const midnight = new Date('2026-11-20T00:00:00.000Z');

    expect(
      toAcademyCompletionView({
        academyCompletedAt: midnight,
        externalTrainingCompletedAt: new Date(midnight),
      }).isExternal,
    ).toBe(false);
  });
});
