import { randomUUID } from 'node:crypto';
import {
  getAuthenticatedPrincipalId,
  login,
} from '../../src/clients/api/auth.client';
import { generatedApi } from '../../src/clients/api/generated-api';
import {
  getEffectiveDefaultModel,
  permitEmbeddingModel,
} from '../../src/clients/api/models.client';
import {
  createEmptyThread,
  uploadThreadFile,
} from '../../src/clients/api/threads.client';
import { findOrganizationUsage } from '../../src/clients/usage-database.client';
import { createApiContext } from '../../src/factories/api-context.factory';
import { createOrg } from '../../src/factories/org.factory';
import { createPdf } from '../../src/factories/pdf.factory';
import { test, expect } from '../../src/fixtures/test';

// The OCR contract server reports one billed page for every request, and the
// mock embeddings report input tokens. Whether they are charged depends on
// the OCR platform price and the embedding model's catalog token cost, which
// these tests leave unset: other specs rely on it.
const TIMEOUT = { timeout: 60_000 };

test('a PDF uploaded to a chat is billed as document processing of its uploader: a page entry per OCR call and one embedding entry', async () => {
  test.setTimeout(120_000);
  const key = randomUUID().slice(0, 8);
  const org = await createOrg(
    `document-billing-${key}`,
    test.info().outputPath(`document-billing-${key}.json`),
  );
  const api = await createApiContext({ cookies: [], origins: [] });
  try {
    await login(api, org.admin.email, org.admin.password);
    await permitEmbeddingModel(api);
    const uploaderId = await getAuthenticatedPrincipalId(api);
    const defaultModel = await getEffectiveDefaultModel(api);
    const threadId = (await createEmptyThread(api, defaultModel?.id ?? '')).id;

    const sourceId = await uploadThreadFile(api, threadId, {
      name: `bebauungsplan-${key}.pdf`,
      mimeType: 'application/pdf',
      buffer: createPdf('Bebauungsplan Nr. 12: Satzungsbeschluss', key),
    });
    await expect
      .poll(async () => {
        const sources =
          await generatedApi.threadSourcesControllerGetThreadSources(threadId, {
            api,
          });
        return sources.find(({ id }) => id === sourceId)?.status;
      }, TIMEOUT)
      .toBe('ready');

    const uploader = {
      category: 'document_processing',
      attribution: 'user',
      userId: uploaderId,
    };
    const usage = await findOrganizationUsage(org.orgId);
    expect(usage).toEqual([
      expect.objectContaining({
        ...uploader,
        kind: 'pages',
        provider: 'mistral',
        pages: 1,
      }),
      expect.objectContaining({ ...uploader, kind: 'tokens' }),
    ]);
    expect(usage[1].inputTokens).toBeGreaterThan(0);
  } finally {
    await api.dispose();
  }
});

test('OCR of an inline PDF in an OpenAI-compatible request is billed as api usage of the calling key', async ({
  api,
  publicApi,
  org,
}) => {
  const apiKey = await generatedApi.apiKeysControllerCreateApiKey(
    { name: `E2E inline PDF billing ${Date.now()}` },
    { api },
  );
  const pdf = createPdf('Haushaltssatzung 2027', randomUUID());

  const response = await publicApi.post(
    '/api/openai-compat/v1/chat/completions',
    {
      headers: { Authorization: `Bearer ${apiKey.secret}` },
      data: {
        model: org.defaultModel.name,
        messages: [
          {
            role: 'user',
            content: [
              {
                type: 'file',
                file: {
                  filename: 'haushaltssatzung.pdf',
                  file_data: `data:application/pdf;base64,${pdf.toString('base64')}`,
                },
              },
              { type: 'text', text: 'Summarize the document.' },
            ],
          },
        ],
      },
    },
  );
  expect(response.status()).toBe(200);

  await expect
    .poll(
      async () =>
        (await findOrganizationUsage(org.orgId))
          .filter(({ apiKeyId }) => apiKeyId === apiKey.id)
          .map(({ kind, category, attribution, pages }) => ({
            kind,
            category,
            attribution,
            pages,
          })),
      TIMEOUT,
    )
    .toEqual([
      { kind: 'pages', category: 'api', attribution: 'api_key', pages: 1 },
      { kind: 'tokens', category: 'api', attribution: 'api_key', pages: null },
    ]);
});
