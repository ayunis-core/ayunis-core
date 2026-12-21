import { describe, expect, it } from 'vitest';

import { normalizeSchemaForOpenAI } from './normalize-schema';

describe('normalizeSchemaForOpenAI', () => {
  it('flattens top-level combinators, which OpenAI rejects even when non-strict', () => {
    expect(
      normalizeSchemaForOpenAI({
        type: 'object',
        oneOf: [
          { properties: { a: { type: 'string' } }, required: ['a'] },
          { properties: { b: { type: 'number' } }, required: ['b'] },
        ],
      }),
    ).toEqual({
      type: 'object',
      properties: { a: { type: 'string' }, b: { type: 'number' } },
    });
  });

  it('converts draft-04 boolean exclusive bounds to their numeric form', () => {
    expect(
      normalizeSchemaForOpenAI({
        type: 'object',
        properties: {
          page: { type: 'integer', minimum: 0, exclusiveMinimum: true },
          n: { type: 'number', exclusiveMaximum: false },
        },
      }),
    ).toEqual({
      type: 'object',
      properties: {
        page: { type: 'integer', exclusiveMinimum: 0 },
        n: { type: 'number' },
      },
    });
  });
});
