import { describe, expect, it } from 'vitest';
import { createRequire } from './modules';

describe('createRequire', () => {
  it('rejects a module outside the allowlist and names the allowed ones', () => {
    const require = createRequire({ react: {} });

    expect(() => require('lodash')).toThrow(
      'Cannot import "lodash". Only these modules are available: react.',
    );
  });

  it("accepts a stylesheet import of an allowed library, as in React Flow's own examples", () => {
    const require = createRequire({ '@xyflow/react': {} });

    expect(() => require('@xyflow/react/dist/style.css')).not.toThrow();
    expect(() => require('leaflet/dist/leaflet.css')).toThrow(
      'Cannot import "leaflet/dist/leaflet.css".',
    );
  });
});
