import {
  chat,
  createChat,
  defaultModel,
  NO_MEMORY,
  reportMemory,
} from "../../src/clients/api/memory.client";
import {
  setChatHistoryAccess,
  setMemoryAccess,
} from "../../src/clients/api/models.client";
import {
  NO_PAST_CHATS,
  WITH_PAST_CHATS,
  createPastChatsChat,
  grepPastChats,
  listedPastChatIds,
  reportPastChats,
} from "../../src/clients/api/past-chats.client";
import {
  handOffSessionToExcel,
  handOffSessionToOutlook,
  withPaneApi,
} from "../../src/clients/api/session-tokens.client";
import { createMemberSession } from "../../src/factories/user.factory";
import { expect, test } from "../../src/fixtures/test";

// A user's chats are one set: an Outlook or Excel chat recalls the chats of
// every surface, while each surface's list shows only its own chats.
test("offers Outlook and Excel chats the user’s past chats from every surface once an admin allowed them, never a colleague’s", async ({
  api,
  mail,
}) => {
  test.setTimeout(180_000);
  const key = `past-chats-office-${Date.now()}`;
  const model = await defaultModel(api);
  const colleague = await createMemberSession(api, mail, `${key}-colleague`);
  const outlook = await handOffSessionToOutlook(api);
  const excel = await handOffSessionToExcel(api);
  try {
    const webChat = await createPastChatsChat(api);
    await chat(api, webChat, "Bauantrag für die Musterstraße");
    const colleagueChat = await createPastChatsChat(colleague.api);
    await chat(colleague.api, colleagueChat, "Bauantrag für die Musterstraße");

    await withPaneApi(outlook.accessToken, async (outlookPane) => {
      await withPaneApi(excel.accessToken, async (excelPane) => {
        const outlookChat = await createChat(outlookPane, model.id);
        const excelChat = await createChat(excelPane, model.id);

        expect(await reportPastChats(outlookPane, outlookChat)).toEqual(
          NO_PAST_CHATS,
        );
        expect(await reportPastChats(excelPane, excelChat)).toEqual(
          NO_PAST_CHATS,
        );

        await setChatHistoryAccess(api, model.id, true);
        await setMemoryAccess(api, model.id, true);

        expect(await reportPastChats(outlookPane, outlookChat)).toEqual(
          WITH_PAST_CHATS,
        );
        expect(await reportPastChats(excelPane, excelChat)).toEqual(
          WITH_PAST_CHATS,
        );
        // Memory stays with the web app even on a model that allows it.
        expect(await reportMemory(outlookPane, outlookChat)).toEqual(NO_MEMORY);
        expect(await reportMemory(excelPane, excelChat)).toEqual(NO_MEMORY);

        // An alternation never matches its own call, which the chat keeps.
        const { matches } = await grepPastChats(outlookPane, outlookChat, {
          pattern: "musterstra(ss|ß)e",
        });
        expect(matches.map(({ threadId }) => threadId)).toEqual([webChat]);

        const listedInExcel = await listedPastChatIds(excelPane, excelChat);
        expect(listedInExcel).toEqual(
          expect.arrayContaining([webChat, outlookChat]),
        );
        expect(listedInExcel).not.toContain(colleagueChat);
        expect(listedInExcel).not.toContain(excelChat);
      });
    });
  } finally {
    await setChatHistoryAccess(api, model.id, false);
    await setMemoryAccess(api, model.id, false);
    await colleague.api.dispose();
  }
});
