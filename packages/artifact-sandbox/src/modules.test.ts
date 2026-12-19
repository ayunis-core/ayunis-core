import { describe, expect, it } from 'vitest';
import { createRequire } from './modules';

describe('createRequire', () => {
  it('rejects a module outside the allowlist and names the allowed ones', () => {
    const require = createRequire({ react: {} });

    expect(() => require('lodash')).toThrow(
      'Cannot import "lodash". Only these modules are available: react.',
    );
  });
});
