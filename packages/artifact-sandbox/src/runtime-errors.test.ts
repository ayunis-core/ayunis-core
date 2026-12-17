import { describe, expect, it, vi } from 'vitest';
import { createDatasetStore } from './data/store';
import type { ParentChannel } from './messages';
import { listenForRuntimeErrors } from './runtime-errors';

function channel(): ParentChannel {
  return {
    appOrigin: 'https://app.example',
    reportError: vi.fn(),
    postError: vi.fn(),
    reportReady: vi.fn(),
    reportPng: vi.fn(),
    reportLayout: vi.fn(),
    reportDescription: vi.fn(),
    navigate: vi.fn(),
    requestData: vi.fn(),
  };
}

function throwAsync(message: string): void {
  window.dispatchEvent(
    new ErrorEvent('error', { error: new Error(message), message }),
  );
}

describe('listenForRuntimeErrors', () => {
  it('ignores an error from code that ran on the empty rows before the data arrived, and reports later ones', () => {
    const parent = channel();
    const store = createDatasetStore();
    listenForRuntimeErrors(parent.reportError, store);

    throwAsync('rows[0] is undefined');
    expect(parent.reportError).not.toHaveBeenCalled();

    store.receive([]);
    throwAsync('broken with data');
    expect(parent.reportError).toHaveBeenCalledOnce();
    expect(parent.reportError).toHaveBeenCalledWith(
      expect.stringContaining('broken with data'),
    );
  });
});
