import type { OpenAPIObject } from '@nestjs/swagger';
import { createEmbeddedApiDocument } from './embedded-api-document';

function document(): OpenAPIObject {
  return {
    openapi: '3.0.0',
    info: { title: 'Ayunis Core API', version: '1.0' },
    paths: {
      '/api/threads': {
        get: {
          ...{ 'x-surface-scope': 'chat' },
          responses: {
            '200': {
              description: 'Threads',
              content: {
                'application/json': {
                  schema: { $ref: '#/components/schemas/Thread' },
                },
              },
            },
          },
        },
      },
      '/api/admin/users': {
        get: { responses: { '200': { description: 'Users' } } },
      },
    },
    components: {
      schemas: {
        Thread: {
          type: 'object',
          properties: { message: { $ref: '#/components/schemas/Message' } },
        },
        Message: { type: 'object' },
        AdminUser: { type: 'object' },
      },
    },
  };
}

describe('embedded API document', () => {
  it('omits operations without a scope granted to an embedded surface', () => {
    const embedded = createEmbeddedApiDocument(document());
    expect(Object.keys(embedded.paths)).toEqual(['/api/threads']);
  });

  it('keeps referenced DTOs transitively without exposing unrelated DTOs', () => {
    const embedded = createEmbeddedApiDocument(document());
    expect(Object.keys(embedded.components?.schemas ?? {})).toEqual([
      'Thread',
      'Message',
    ]);
  });

  it('does not mutate the full Web API specification', () => {
    const full = document();
    const original = structuredClone(full);
    createEmbeddedApiDocument(full);
    expect(full).toEqual(original);
  });
});
