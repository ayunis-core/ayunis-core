import { randomUUID } from "node:crypto";
import type { APIRequestContext, BrowserContext } from "@playwright/test";
import { login } from "../../src/clients/api/auth.client";
import { dismissWelcomeVideo } from "../../src/clients/api/onboarding.client";
import { generatedApi } from "../../src/clients/api/generated-api";
import { permitEmbeddingModel } from "../../src/clients/api/models.client";
import {
  createRoutine,
  finishingRoutine,
  getRoutine,
  listRoutineKnowledgeBases,
  listRoutineThreads,
  requestRoutineLinkAdd,
  requestRoutineLinkRemoval,
  requestRoutineLinks,
  runRoutineNow,
} from "../../src/clients/api/routines.client";
import { getThread } from "../../src/clients/api/threads.client";
import { createApiContext } from "../../src/factories/api-context.factory";
import { createOrg } from "../../src/factories/org.factory";
import { createMemberSession } from "../../src/factories/user.factory";
import { test, expect } from "../../src/fixtures/test";

const emptySession = { cookies: [], origins: [] };

/** Runs the routine and returns the thread its run created. */
async function runToEnd(api: APIRequestContext, routineId: string) {
  const before = new Set(
    (await listRoutineThreads(api, routineId)).map(({ id }) => id),
  );
  await runRoutineNow(api, routineId);
  await expect
    .poll(async () => (await getRoutine(api, routineId)).lastRunStatus, {
      timeout: 30_000,
    })
    .toBe("succeeded");
  const created = (await listRoutineThreads(api, routineId)).filter(
    ({ id }) => !before.has(id),
  );
  expect(created).toHaveLength(1);
  return getThread(api, created[0].id);
}

const knowledgeBaseIds = async (api: APIRequestContext, routineId: string) =>
  (await listRoutineKnowledgeBases(api, routineId)).map(({ id }) => id);

// Permits an embedding model, so it runs in its own organization.
test("a routine uses only its owner's personal knowledge bases, and only while they are personal", async ({
  browser,
  mail,
}) => {
  test.setTimeout(180_000);
  const key = randomUUID().slice(0, 8);
  const org = await createOrg(
    `routine-kb-${key}`,
    test.info().outputPath("routine-kb-org.json"),
  );
  // The routine's owner; the admin can move knowledge bases to the organization.
  const ownerApi = await createApiContext(emptySession);
  await login(ownerApi, org.admin.email, org.admin.password);
  await dismissWelcomeVideo(ownerApi);
  const { api: memberApi } = await createMemberSession(
    ownerApi,
    mail,
    `routine-kb-${key}`,
  );
  const contexts: BrowserContext[] = [];
  try {
    const routine = await createRoutine(
      ownerApi,
      finishingRoutine(`Satzungsänderungen ${key}`),
    );
    const ownerContext = await browser.newContext({
      storageState: await ownerApi.storageState(),
    });
    contexts.push(ownerContext);
    const ownerPage = await ownerContext.newPage();
    const openKnowledgeBasesTab = async () => {
      await ownerPage.goto(`/routines/${routine.id}`);
      await ownerPage.getByTestId("routine-context-tab-knowledge-bases").click();
    };

    // Without an embedding model there are no knowledge bases to pick.
    await ownerPage.goto(`/routines/${routine.id}`);
    await expect(
      ownerPage.getByTestId("routine-context-tab-integrations"),
    ).toBeVisible();
    await expect(
      ownerPage.getByTestId("routine-context-tab-knowledge-bases"),
    ).toHaveCount(0);

    await permitEmbeddingModel(ownerApi);
    const othersKnowledgeBase = await generatedApi.knowledgeBasesControllerCreate(
      { ownerType: "personal", name: `Fremde Satzungen ${key}`, description: "" },
      { api: memberApi },
    );
    const knowledgeBase = await generatedApi.knowledgeBasesControllerCreate(
      { ownerType: "personal", name: `Satzungen ${key}`, description: "" },
      { api: ownerApi },
    );

    // Another user's personal knowledge base
    expect(
      (
        await requestRoutineLinkAdd(
          ownerApi,
          routine.id,
          "knowledge-bases",
          othersKnowledgeBase.id,
        )
      ).status(),
    ).toBe(404);
    await openKnowledgeBasesTab();
    await expect(
      ownerPage.getByTestId(`routine-knowledge-base-${othersKnowledgeBase.id}`),
    ).toHaveCount(0);

    // The owner's own
    await ownerPage
      .getByTestId(`routine-knowledge-base-${knowledgeBase.id}`)
      .click();
    await expect.poll(() => knowledgeBaseIds(ownerApi, routine.id)).toEqual([
      knowledgeBase.id,
    ]);
    const personalRun = await runToEnd(ownerApi, routine.id);
    expect(personalRun.knowledgeBases.map(({ id }) => id)).toEqual([
      knowledgeBase.id,
    ]);

    // Nobody but the routine's owner reaches its links.
    for (const kind of ["mcp-integrations", "knowledge-bases"] as const) {
      const responses = await Promise.all([
        requestRoutineLinks(memberApi, routine.id, kind),
        requestRoutineLinkAdd(memberApi, routine.id, kind, othersKnowledgeBase.id),
        requestRoutineLinkRemoval(memberApi, routine.id, kind, knowledgeBase.id),
      ]);
      expect(responses.map((response) => response.status())).toEqual([
        404, 404, 404,
      ]);
    }

    // Moved to the organization, it counts as removed.
    await generatedApi.knowledgeBaseOwnerControllerChangeOwner(
      knowledgeBase.id,
      { ownerType: "org" },
      { api: ownerApi },
    );
    expect(await knowledgeBaseIds(ownerApi, routine.id)).toEqual([]);
    const orgRun = await runToEnd(ownerApi, routine.id);
    expect(orgRun.knowledgeBases).toEqual([]);

    // Personal again, it is back.
    await generatedApi.knowledgeBaseOwnerControllerChangeOwner(
      knowledgeBase.id,
      { ownerType: "personal" },
      { api: ownerApi },
    );
    expect(await knowledgeBaseIds(ownerApi, routine.id)).toEqual([
      knowledgeBase.id,
    ]);
  } finally {
    await Promise.all(contexts.map((context) => context.close()));
    await memberApi.dispose();
    await ownerApi.dispose();
  }
});
