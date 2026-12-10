import { randomUUID } from 'node:crypto';
import type { APIRequestContext } from '@playwright/test';
import { login } from '../../src/clients/api/auth.client';
import { generatedApi } from '../../src/clients/api/generated-api';
import {
  createOcrCatalogModel,
  deleteCatalogModel,
  findOcrPermitId,
  getConfiguredOcrCandidates,
  permitEmbeddingModel,
  removeOcrPermit,
  requestAvailableOcrModels,
  requestPermitModel,
  requestRemovePermittedModel,
  requestTeamModelGrant,
  setOcrCatalogModelArchived,
} from '../../src/clients/api/models.client';
import { createTeam, deleteTeam } from '../../src/clients/api/teams.client';
import { ocrMock, ocrModelMarker } from '../../src/clients/mistral-ocr-mock.client';
import { CreateKnowledgeBaseDtoOwnerType } from '../../src/clients/generated/ayunisCoreAPI.schemas';
import { createNewOrgAdminSession } from '../../src/factories/org.factory';
import { createPdf } from '../../src/factories/pdf.factory';
import { createMemberSession } from '../../src/factories/user.factory';
import { test, expect } from '../../src/fixtures/test';

const DEFAULT_OCR_MODEL = 'mistral-ocr-latest';

test("an admin chooses the org's OCR model, documents are read with it, removing or archiving it falls back to the default, and another choice replaces an archived one", async ({
  api,
  page,
  publicApi,
}) => {
  test.slow();
  await login(publicApi, 'admin@demo.local', 'admin');
  const key = randomUUID().slice(0, 8);
  const ocrModel = await createOcrCatalogModel(publicApi, `e2e-ocr-${key}`);
  const replacement = await createOcrCatalogModel(
    publicApi,
    `e2e-ocr-replacement-${key}`,
  );
  await permitEmbeddingModel(api);
  const knowledgeBase = await generatedApi.knowledgeBasesControllerCreate(
    {
      ownerType: CreateKnowledgeBaseDtoOwnerType.personal,
      name: `OCR ${ocrModel.name}`,
    },
    { api },
  );
  try {
    expect(await readModelsOf(api, publicApi, knowledgeBase.id)).toEqual([
      DEFAULT_OCR_MODEL,
    ]);

    await page.goto('/admin-settings/models');
    const toggle = page.getByTestId(`org-model-${ocrModel.id}-toggle`);
    await expect(page.getByTestId('org-model-ocr-card')).toContainText(
      ocrModel.displayName,
    );
    await toggle.click();
    await expect(toggle).toBeChecked();
    await expect.poll(() => findOcrPermitId(api, ocrModel.id)).toBeDefined();
    expect(await readModelsOf(api, publicApi, knowledgeBase.id)).toEqual([
      ocrModel.name,
    ]);

    await toggle.click();
    await page.getByTestId('confirmation-confirm').click();
    await expect(toggle).not.toBeChecked();
    await expect.poll(() => findOcrPermitId(api, ocrModel.id)).toBeUndefined();
    expect(await readModelsOf(api, publicApi, knowledgeBase.id)).toEqual([
      DEFAULT_OCR_MODEL,
    ]);

    await generatedApi.modelsControllerCreatePermittedModel(
      { modelId: ocrModel.id },
      { api },
    );
    await setOcrCatalogModelArchived(publicApi, ocrModel, true);
    expect(await readModelsOf(api, publicApi, knowledgeBase.id)).toEqual([
      DEFAULT_OCR_MODEL,
    ]);

    // Choosing another model replaces the archived one's permit, so
    // unarchiving it later leaves the org with one OCR model.
    await generatedApi.modelsControllerCreatePermittedModel(
      { modelId: replacement.id },
      { api },
    );
    await setOcrCatalogModelArchived(publicApi, ocrModel, false);
    expect(await findOcrPermitId(api, ocrModel.id)).toBeUndefined();
    expect(await readModelsOf(api, publicApi, knowledgeBase.id)).toEqual([
      replacement.name,
    ]);
  } finally {
    await setOcrCatalogModelArchived(publicApi, ocrModel, false);
    await removeOcrPermit(api, ocrModel.id);
    await removeOcrPermit(api, replacement.id);
    await deleteCatalogModel(publicApi, ocrModel.id);
    await deleteCatalogModel(publicApi, replacement.id);
    await generatedApi.knowledgeBasesControllerDelete(knowledgeBase.id, { api });
  }
});

test("only the org's admins choose its OCR model, another org neither sees nor removes it, and a second or team-scoped OCR permit is rejected", async ({
  api,
  mail,
  publicApi,
}) => {
  test.slow();
  const key = randomUUID().slice(0, 8);
  await login(publicApi, 'admin@demo.local', 'admin');
  const ocrModel = await createOcrCatalogModel(publicApi, `e2e-ocr-a-${key}`);
  const secondOcrModel = await createOcrCatalogModel(
    publicApi,
    `e2e-ocr-b-${key}`,
  );
  const { api: memberApi } = await createMemberSession(api, mail, key);
  const { api: otherAdminApi } = await createNewOrgAdminSession(`ocr-${key}`);
  const team = await createTeam(api, `OCR ${key}`);
  try {
    expect((await requestAvailableOcrModels(memberApi)).status()).toBe(403);
    expect(
      (await requestPermitModel(memberApi, ocrModel.id)).status(),
    ).toBe(403);
    expect(await findOcrPermitId(api, ocrModel.id)).toBeUndefined();

    const permit = await requestPermitModel(api, ocrModel.id);
    expect(permit.status()).toBe(201);
    const permitId = await findOcrPermitId(api, ocrModel.id);
    expect(permitId).toBeDefined();

    const otherOrgView = (await getConfiguredOcrCandidates(otherAdminApi)).find(
      (model) => model.modelId === ocrModel.id,
    );
    expect(otherOrgView).toMatchObject({ isPermitted: false });
    expect(otherOrgView?.permittedModelId).toBeFalsy();
    expect(
      (await requestRemovePermittedModel(otherAdminApi, permitId!)).status(),
    ).toBe(403);
    expect(
      (await requestRemovePermittedModel(memberApi, permitId!)).status(),
    ).toBe(403);
    expect(await findOcrPermitId(api, ocrModel.id)).toBe(permitId);

    const second = await requestPermitModel(api, secondOcrModel.id);
    expect(second.status()).toBe(400);
    expect(await second.json()).toMatchObject({
      code: 'MULTIPLE_OCR_MODELS_NOT_ALLOWED',
    });
    const teamGrant = await requestTeamModelGrant(api, team.id, ocrModel.id);
    expect(teamGrant.status()).toBe(400);
    expect(await teamGrant.json()).toMatchObject({
      code: 'MODEL_NOT_RESTRICTABLE_FOR_TEAM',
    });
    expect(await findOcrPermitId(api, secondOcrModel.id)).toBeUndefined();
  } finally {
    await removeOcrPermit(api, ocrModel.id);
    await deleteCatalogModel(publicApi, ocrModel.id);
    await deleteCatalogModel(publicApi, secondOcrModel.id);
    await deleteTeam(api, team.id);
    await memberApi.dispose();
    await otherAdminApi.dispose();
  }
});

/** The OCR models a freshly uploaded PDF was read with. */
async function readModelsOf(
  api: APIRequestContext,
  ocrMockApi: APIRequestContext,
  knowledgeBaseId: string,
): Promise<string[]> {
  const marker = ocrModelMarker();
  const response = await api.post(
    `/api/knowledge-bases/${knowledgeBaseId}/documents`,
    {
      multipart: {
        file: {
          name: `${marker}.pdf`,
          mimeType: 'application/pdf',
          buffer: createPdf('Haushaltssatzung 2027', marker),
        },
      },
    },
  );
  expect(response.ok()).toBe(true);
  const { id } = (await response.json()) as { id: string };
  await expect
    .poll(
      async () =>
        (
          await generatedApi.knowledgeBasesControllerListDocuments(
            knowledgeBaseId,
            { api },
          )
        ).data.find((document) => document.id === id)?.status,
      { timeout: 30_000 },
    )
    .toBe('ready');
  return ocrMock.modelsFor(ocrMockApi, marker);
}
