import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { AcademyCoverageSummary } from './AcademyCoverageSummary';

vi.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (key: string, options?: Record<string, number>) =>
      `${key} ${JSON.stringify(options ?? {})}`,
  }),
}));

const chapter = (chapterId: string, confirmedInAcademy: boolean) => ({
  chapterId,
  title: `Chapter ${chapterId}`,
  confirmedInAcademy,
});

const row = (chapterId: string) =>
  screen.getByTestId(`academy-external-training-chapter-${chapterId}`);

describe('AcademyCoverageSummary', () => {
  afterEach(cleanup);

  it('lists every chapter and marks only the ones confirmed in the Academy', () => {
    render(
      <AcademyCoverageSummary
        chapters={[chapter('a', true), chapter('b', false)]}
      />,
    );
    expect(
      screen.getByTestId('academy-external-training-coverage').textContent,
    ).toContain('{"confirmed":1,"total":2}');
    expect(row('a').textContent).toContain('Chapter a');
    expect(row('a').textContent).toContain('confirmedInAcademy');
    expect(row('b').textContent).toBe('Chapter b');
  });

  it('says nothing about a chapter the member did not do in the Academy', () => {
    render(
      <AcademyCoverageSummary
        chapters={[chapter('a', false), chapter('b', false)]}
      />,
    );
    const summary = screen.getByTestId('academy-external-training-coverage');
    expect(summary.textContent).toContain('{"confirmed":0,"total":2}');
    expect(row('a').textContent).toBe('Chapter a');
    expect(row('b').textContent).toBe('Chapter b');
    expect(summary.textContent).not.toContain('2026');
  });
});
