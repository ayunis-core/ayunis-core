import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { EventEmitter2 } from '@nestjs/event-emitter';
import type * as AnonymizeClient from 'src/common/clients/anonymize/client';
import { AnonymizationMeasurementService } from './anonymization-measurement.service';
import { PresidioAnonymizationProvider } from './presidio-anonymization.provider';

// Only the generated wrapper is replaced, so the request can target the test
// server; it still goes through the real axios client and real sockets.
let mockServiceUrl = '';
jest.mock(
  'src/common/clients/anonymize/generated/mSPresidioPIIDetectionAPI',
  () => ({
    getMSPresidioPIIDetectionAPI: () => ({
      analyzeTextAnalyzePost: (data: unknown) =>
        jest
          .requireActual<typeof AnonymizeClient>(
            'src/common/clients/anonymize/client',
          )
          .anonymizeAxiosInstance({
            url: `${mockServiceUrl}/analyze`,
            method: 'POST',
            data,
          }),
    }),
  }),
);

const RESTART_GAP_MS = 3_000;

function listen(server: Server, port: number): Promise<number> {
  return new Promise((resolve) =>
    server.listen(port, '127.0.0.1', () =>
      resolve((server.address() as AddressInfo).port),
    ),
  );
}

function close(server: Server): Promise<void> {
  return new Promise((resolve) => server.close(() => resolve()));
}

// Replays a deploy against real sockets, through the real HTTP client: the old
// container drops the request it was working on, the port refuses connections
// for a while, then the new container answers (AYC-1702).
describe('PresidioAnonymizationProvider across a service restart', () => {
  let provider: PresidioAnonymizationProvider;
  let port: number;
  let replacement: Server | undefined;
  let requestsSeenByOldService = 0;
  let requestsSeenByNewService = 0;

  beforeAll(async () => {
    const oldService = createServer((request) => {
      requestsSeenByOldService += 1;
      request.socket.destroy();
      void close(oldService).then(() =>
        setTimeout(() => {
          replacement = createServer((_request, response) => {
            requestsSeenByNewService += 1;
            response.setHeader('Content-Type', 'application/json');
            response.end(
              JSON.stringify({
                results: [
                  { entity_type: 'PERSON', start: 0, end: 4, score: 0.9 },
                ],
              }),
            );
          });
          void listen(replacement, port);
        }, RESTART_GAP_MS),
      );
    });
    port = await listen(oldService, 0);

    mockServiceUrl = `http://127.0.0.1:${port}`;
    provider = new PresidioAnonymizationProvider(
      new AnonymizationMeasurementService(
        { key: '', detectorVersion: '', expiresAt: '' },
        new EventEmitter2(),
      ),
    );
  });

  afterAll(async () => {
    if (replacement) {
      replacement.closeAllConnections();
      await close(replacement);
    }
  });

  it('completes a detection that was in flight when the service went down', async () => {
    const detections = await provider.detect('Dani wohnt in Bonn');

    expect(detections).toEqual([
      expect.objectContaining({ text: 'Dani', entityType: 'PERSON' }),
    ]);
    expect(requestsSeenByOldService).toBe(1);
    expect(requestsSeenByNewService).toBe(1);
  }, 15_000);
});
