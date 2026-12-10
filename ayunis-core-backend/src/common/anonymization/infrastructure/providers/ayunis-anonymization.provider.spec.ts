import { createServer, type IncomingHttpHeaders, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { Logger } from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { AnonymizationMeasurementService } from './anonymization-measurement.service';
import { AyunisAnonymizationProvider } from './ayunis-anonymization.provider';
import { PresidioAnonymizationProvider } from './presidio-anonymization.provider';
import { AnonymizeTextUseCase } from 'src/common/anonymization/application/use-cases/anonymize-text/anonymize-text.use-case';
import { AnonymizeTextCommand } from 'src/common/anonymization/application/use-cases/anonymize-text/anonymize-text.command';
import {
  AnonymizationFailedError,
  AnonymizationInputTooLongError,
} from 'src/common/anonymization/application/anonymization.errors';
import { PiiCategory } from 'src/common/anonymization/domain/pii-category.enum';
import { PiiWhitelistEntry } from 'src/common/anonymization/domain/pii-whitelist-entry';
import type { Detection } from 'src/common/clients/ayunis-inference/generated/ayunisInference.schemas';
import type { RecognizerResult } from 'src/common/clients/anonymize/generated/mSPresidioPIIDetectionAPI.schemas';

const mockPresidioAnalyze = jest.fn();
jest.mock(
  'src/common/clients/anonymize/generated/mSPresidioPIIDetectionAPI',
  () => ({
    getMSPresidioPIIDetectionAPI: () => ({
      analyzeTextAnalyzePost: mockPresidioAnalyze,
    }),
  }),
);

const TOKEN = 'inference-token';

interface ReceivedRequest {
  url: string | undefined;
  headers: IncomingHttpHeaders;
  body: unknown;
}

interface StubResponse {
  status: number;
  body: unknown;
}

describe('AyunisAnonymizationProvider', () => {
  let server: Server;
  let baseUrl: string;
  let received: ReceivedRequest[];
  let respond: (body: { text: string }) => StubResponse;
  const env = { ...process.env };

  beforeAll(async () => {
    server = createServer((req, res) => {
      let raw = '';
      req.on('data', (chunk: Buffer) => (raw += chunk.toString()));
      req.on('end', () => {
        const body = JSON.parse(raw) as { text: string };
        received.push({ url: req.url, headers: req.headers, body });
        const { status, body: responseBody } = respond(body);
        res.writeHead(status, { 'content-type': 'application/json' });
        res.end(JSON.stringify(responseBody));
      });
    });
    await new Promise<void>((resolve) =>
      server.listen(0, '127.0.0.1', resolve),
    );
    baseUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  });

  afterAll(async () => {
    process.env = env;
    await new Promise((resolve) => server.close(resolve));
  });

  beforeEach(() => {
    process.env.AYUNIS_INFERENCE_BASE_URL = baseUrl;
    process.env.AYUNIS_INFERENCE_AUTH_TOKEN = TOKEN;
    received = [];
    respond = () => ({ status: 200, body: { detections: [] } });
  });

  const measurement = () =>
    new AnonymizationMeasurementService(
      { key: '', detectorVersion: '', expiresAt: '' },
      new EventEmitter2(),
    );
  const provider = () => new AyunisAnonymizationProvider(measurement());
  const detectionsAt = (detections: Detection[]) => {
    respond = () => ({ status: 200, body: { detections } });
  };

  it('sends the whole text to /anonymize with the configured bearer token', async () => {
    await provider().detect('Ich bin der Dani');

    expect(received).toEqual([
      expect.objectContaining({
        url: '/anonymize',
        headers: expect.objectContaining({
          authorization: `Bearer ${TOKEN}`,
        }),
        body: { text: 'Ich bin der Dani' },
      }),
    ]);
  });

  it('passes the entities as the category filter', async () => {
    await provider().detect('Ich bin der Dani', [
      PiiCategory.PERSON_NAME,
      PiiCategory.EMAIL_ADDRESS,
    ]);

    expect(received[0].body).toEqual({
      text: 'Ich bin der Dani',
      categories: ['person_name', 'email_address'],
    });
  });

  it('rejects a filter value that is no category without sending the text', async () => {
    await expect(
      provider().detect('Ich bin der Dani', ['PERSON']),
    ).rejects.toThrow(AnonymizationFailedError);
    expect(received).toHaveLength(0);
  });

  it('rejects text beyond the input limit without sending it', async () => {
    await expect(provider().detect('a'.repeat(60_001))).rejects.toThrow(
      AnonymizationInputTooLongError,
    );
    expect(received).toHaveLength(0);
  });

  it('accepts a text at the limit counted in code points', async () => {
    await expect(provider().detect('😀'.repeat(60_000))).resolves.toEqual([]);
  });

  // The service counts code points; substring/slice count UTF-16 units, where
  // an emoji is two. Untranslated, every span after one would be shifted
  // (AYC-905).
  it('masks the right characters when an emoji precedes the PII', async () => {
    const text = 'Hi \u{1F600} ich bin Dani, Mail dani@example.org';
    detectionsAt([
      {
        category: 'person_name',
        entity_type: 'PERSON',
        start: 13,
        end: 17,
        score: 0.9,
      },
      {
        category: 'email_address',
        entity_type: 'EMAIL_ADDRESS',
        start: 24,
        end: 40,
        score: 1,
      },
    ]);

    const result = await new AnonymizeTextUseCase(provider()).execute(
      new AnonymizeTextCommand(text, undefined, undefined, []),
    );

    expect(result.anonymizedText).toBe(
      'Hi \u{1F600} ich bin {{pii:PERSON_NAME_1}}, Mail {{pii:EMAIL_ADDRESS_1}}',
    );
    expect(result.newMasks.map((mask) => mask.value)).toEqual([
      'Dani',
      'dani@example.org',
    ]);
  });

  it('masks and whitelists the same detections as the Presidio adapter', async () => {
    const text = 'Dani wohnt in Bonn und arbeitet bei der Stadt Bonn 🙂.';
    const spans: [
      Detection['category'],
      RecognizerResult['entity_type'],
      number,
      number,
    ][] = [
      ['person_name', 'PERSON', 0, 4],
      ['location', 'LOCATION', 14, 18],
      ['organization', 'ORGANIZATION', 40, 50],
    ];
    detectionsAt(
      spans.map(([category, entity_type, start, end]) => ({
        category,
        entity_type,
        start,
        end,
        score: 0.9,
      })),
    );
    mockPresidioAnalyze.mockResolvedValue({
      results: spans.map(([, entity_type, start, end]) => ({
        entity_type,
        start,
        end,
        score: 0.9,
      })),
    });
    const command = new AnonymizeTextCommand(
      text,
      undefined,
      [new PiiWhitelistEntry(PiiCategory.LOCATION, 'bonn')],
      [{ category: PiiCategory.PERSON_NAME, maskIndex: 1, value: 'Dani' }],
    );

    const viaAyunis = await new AnonymizeTextUseCase(provider()).execute(
      command,
    );
    const viaPresidio = await new AnonymizeTextUseCase(
      new PresidioAnonymizationProvider(measurement()),
    ).execute(command);

    expect(viaAyunis.anonymizedText).toBe(
      '{{pii:PERSON_NAME_1}} wohnt in Bonn und arbeitet bei der {{pii:ORGANIZATION_1}} 🙂.',
    );
    expect(viaAyunis).toEqual(viaPresidio);
  });

  it('maps a category the contract does not know yet to OTHER', async () => {
    detectionsAt([
      {
        category: 'future_kind' as Detection['category'],
        entity_type: 'FUTURE',
        start: 0,
        end: 4,
        score: 0.8,
      },
    ]);

    const [detection] = await provider().detect('Dani');

    expect(detection.category).toBe(PiiCategory.OTHER);
  });

  it('classifies an unreachable service as a connection failure of provider ayunis', async () => {
    const closed = createServer();
    await new Promise<void>((resolve) =>
      closed.listen(0, '127.0.0.1', resolve),
    );
    const { port } = closed.address() as AddressInfo;
    await new Promise((resolve) => closed.close(resolve));
    process.env.AYUNIS_INFERENCE_BASE_URL = `http://127.0.0.1:${port}`;

    await expect(provider().detect('Ich bin der Dani')).rejects.toMatchObject({
      code: 'PROVIDER_UNAVAILABLE_CONNECTION_AYUNIS',
      context: expect.objectContaining({ provider: 'ayunis' }),
    });
  });

  it.each([
    [503, 'PROVIDER_UNAVAILABLE_SERVER_AYUNIS'],
    [504, 'PROVIDER_UNAVAILABLE_TIMEOUT_AYUNIS'],
  ])(
    'classifies a %i answer as unavailable and logs no request text',
    async (status, code) => {
      const logError = jest
        .spyOn(Logger.prototype, 'error')
        .mockImplementation(() => undefined);
      respond = () => ({ status, body: { detail: 'Backend overloaded' } });

      await expect(
        provider().detect('Max Mustermann aus Bonn'),
      ).rejects.toMatchObject({ code });

      const [[{ err }]] = logError.mock.calls as [[{ err: object }]];
      logError.mockRestore();
      expect('config' in err).toBe(false);
      expect(
        JSON.stringify(err, Object.getOwnPropertyNames(err)),
      ).not.toContain('Mustermann');
    },
  );

  it('keeps a rejected token as AnonymizationFailedError, not an outage', async () => {
    respond = () => ({
      status: 401,
      body: { detail: 'Missing or invalid bearer token' },
    });

    await expect(provider().detect('Ich bin der Dani')).rejects.toThrow(
      AnonymizationFailedError,
    );
  });
});
