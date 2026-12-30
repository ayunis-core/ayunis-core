import { lazy } from 'react';
import { render, screen } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { VisualBoundary } from './VisualBoundary';

it('keeps the answer and shows the content when a drawing cannot load', async () => {
  // React reports the caught error.
  vi.spyOn(console, 'error').mockImplementation(() => undefined);
  const Drawing = lazy(() => Promise.reject(new Error('chunk is gone')));
  render(
    <p>
      Antwort
      <VisualBoundary loading={null} fallback="Tabelle">
        <Drawing />
      </VisualBoundary>
    </p>,
  );

  expect(await screen.findByText('AntwortTabelle')).toBeTruthy();
});
