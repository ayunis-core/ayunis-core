import { renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { useWorkbookGreeting } from '@/features/excel-workbook/lib/use-workbook-greeting';
import { workbookGreetings } from '@/features/excel-workbook/model/workbook-greetings';

const translation = vi.hoisted(() => ({ language: 'en' }));

vi.mock('react-i18next', () => ({
  useTranslation: () => ({ i18n: translation }),
}));

describe('workbook greeting', () => {
  afterEach(() => {
    translation.language = 'en';
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it('keeps one bilingual variant for the mounted pane', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 10, 29, 9));
    const random = vi.spyOn(Math, 'random').mockReturnValue(0.99);
    const expected = workbookGreetings.morningStart[1];
    const { result, rerender } = renderHook(() => useWorkbookGreeting());

    expect(result.current).toBe(expected.en);

    random.mockReturnValue(0);
    vi.setSystemTime(new Date(2026, 10, 29, 22));
    translation.language = 'de';
    rerender();

    expect(result.current).toBe(expected.de);
    expect(random).toHaveBeenCalledOnce();
  });
});
