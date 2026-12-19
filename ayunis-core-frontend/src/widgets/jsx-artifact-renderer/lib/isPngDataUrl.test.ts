import { describe, expect, it } from 'vitest';
import { isPngDataUrl } from './isPngDataUrl';

describe('isPngDataUrl', () => {
  it('accepts the PNG data URL the sandbox export produces', () => {
    expect(isPngDataUrl('data:image/png;base64,iVBORw0KGgo=')).toBe(true);
  });

  it.each([
    'javascript:alert(document.cookie)',
    'https://attacker.example/payload.png',
    'data:text/html;base64,PHNjcmlwdD4=',
    undefined,
  ])(
    'rejects %s so sandboxed code cannot make the export click navigate',
    (value) => {
      expect(isPngDataUrl(value)).toBe(false);
    },
  );
});
