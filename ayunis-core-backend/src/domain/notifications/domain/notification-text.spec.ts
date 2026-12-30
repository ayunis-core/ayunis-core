import { notificationTextViolation } from './notification-text';

const text = {
  headline: 'Neue Verordnung zur Grundsteuer',
  subheadline: null,
  body: 'Die Verordnung ändert die Hebesätze.',
};

describe('notificationTextViolation', () => {
  it.each([
    ['headline', 200],
    ['subheadline', 300],
    ['body', 10_000],
  ])(
    'accepts a %s of %i characters, not counting surrounding spaces, and rejects a longer one',
    (field, limit) => {
      const ofLength = (length: number) => ({
        ...text,
        [field]: ` ${'A'.repeat(length)} `,
      });

      expect(notificationTextViolation(ofLength(limit))).toBeNull();
      expect(notificationTextViolation(ofLength(limit + 1))).toContain(field);
    },
  );
});
