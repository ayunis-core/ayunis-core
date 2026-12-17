import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { OnboardingShowcase } from './OnboardingShowcase';

vi.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}));

function slideIndex() {
  const slides = Array.from(document.querySelectorAll('.transition-opacity'));
  return slides.findIndex((slide) => slide.classList.contains('opacity-100'));
}

describe('OnboardingShowcase', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.stubGlobal(
      'matchMedia',
      vi.fn(() => ({
        matches: false,
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
      })),
    );
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it('lets the endless animation be paused and played again', () => {
    render(<OnboardingShowcase />);
    const firstSlide = slideIndex();
    expect(firstSlide).toBe(0);

    fireEvent.click(
      screen.getByRole('button', { name: 'onboardingLayout.pauseAnimation' }),
    );
    act(() => vi.advanceTimersByTime(20_000));

    expect(slideIndex()).toBe(firstSlide);
    expect(
      screen.getByTestId('onboarding-showcase-pause').closest('[data-paused]'),
    ).not.toBeNull();

    fireEvent.click(
      screen.getByRole('button', { name: 'onboardingLayout.playAnimation' }),
    );
    act(() => vi.advanceTimersByTime(8_000));

    expect(slideIndex()).not.toBe(firstSlide);
  });
});
