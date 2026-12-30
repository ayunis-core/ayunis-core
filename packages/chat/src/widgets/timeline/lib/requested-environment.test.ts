import { describe, expect, it } from 'vitest';
import { requestedEnvironment } from './requested-environment';

describe('requestedEnvironment', () => {
  it('splits the catalog key into the name and the id prefix the card matches, also when the name has parentheses', () => {
    expect(requestedEnvironment({ name: 'Bauakten (alt) (1a2b3c4d)' })).toEqual(
      { name: 'Bauakten (alt)', idPrefix: '1a2b3c4d' },
    );
  });

  it('names no environment for a key without an id, so the card never matches one by name alone', () => {
    expect(requestedEnvironment({ name: 'Ratsprotokolle' })).toBeUndefined();
  });
});
