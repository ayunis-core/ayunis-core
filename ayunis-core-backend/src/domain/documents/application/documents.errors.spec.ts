import {
  DocumentExportTimeoutError,
  UnexpectedDocumentError,
} from './documents.errors';

describe('UnexpectedDocumentError', () => {
  it('does not expose the caught error in the HTTP response', () => {
    const cause = new Error('database connection string leaked');
    const error = new UnexpectedDocumentError(cause);

    expect(error.cause).toBe(cause);
    expect(error.toHttpException().getResponse()).toEqual({
      code: 'DOCUMENT_UNEXPECTED',
      message: 'Internal server error',
    });
  });
});

describe('DocumentExportTimeoutError', () => {
  it('returns a classified gateway timeout without exposing the renderer error', () => {
    const cause = new Error('Navigation timeout of 30000 ms exceeded');
    const error = new DocumentExportTimeoutError(cause);

    expect(error.cause).toBe(cause);
    expect(error.toHttpException().getStatus()).toBe(504);
    expect(error.toHttpException().getResponse()).toEqual({
      code: 'DOCUMENT_EXPORT_TIMEOUT',
      message: 'Internal server error',
    });
  });
});
