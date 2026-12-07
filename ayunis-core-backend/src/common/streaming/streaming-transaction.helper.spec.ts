import { context, ROOT_CONTEXT, trace } from '@opentelemetry/api';
import type { Span } from '@opentelemetry/api';
import { RPCType, setRPCMetadata } from '@opentelemetry/core';
import { markStreamingTransaction } from './streaming-transaction.helper';

const fakeSpan = () => ({ setAttribute: jest.fn() });

describe('markStreamingTransaction', () => {
  afterEach(() => jest.restoreAllMocks());

  it('labels the HTTP server span, not the request-handler span that never ends when the client disconnects', () => {
    const serverSpan = fakeSpan();
    const requestHandlerSpan = fakeSpan();
    jest
      .spyOn(context, 'active')
      .mockReturnValue(
        setRPCMetadata(
          trace.setSpan(ROOT_CONTEXT, requestHandlerSpan as unknown as Span),
          { type: RPCType.HTTP, span: serverSpan as unknown as Span },
        ),
      );

    markStreamingTransaction();

    expect(serverSpan.setAttribute).toHaveBeenCalledWith(
      'appsignal.namespace',
      'streaming',
    );
    expect(requestHandlerSpan.setAttribute).not.toHaveBeenCalled();
  });
});
